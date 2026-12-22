import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@tessera/ui/components/chart";
import type { ChartConfig } from "@tessera/ui/components/chart";
import { Skeleton } from "@tessera/ui/components/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@tessera/ui/components/tabs";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@tessera/ui/components/toggle-group";
import { formatBytes, formatNumber, splitBytes } from "@tessera/ui/lib/format";
import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";

import { LoadError } from "@/components/admin/list-state";
import { Section } from "@/components/admin/section";
import { CHART_LEAD } from "@/components/admin/tone";
import { useStats, useStatsHistory } from "@/hooks/admin/use-stats";
import { getLocale } from "@/lib/locale";
import * as m from "@/paraglide/messages";

import { buildTrendPoints, byteTicks, trendChange } from "./trend-series";
import type { TrendKey } from "./trend-series";

const RANGES = [7, 30, 90] as const;
type Range = (typeof RANGES)[number];
const DEFAULT_RANGE: Range = 30;

type Metric = "storage" | "shares" | "traffic";
const METRICS: Metric[] = ["storage", "shares", "traffic"];

interface MetricSpec {
  label: () => string;
  /** Said under the chart when the line can move in a way the name does not explain. */
  caveat?: () => string;
  /**
   * The first series leads: it is the coloured one, and the "change" line
   * refers to it.
   */
  series: { key: TrendKey; label: () => string }[];
  format: (value: number) => string;
  /** Axis labels: byte ticks are whole numbers, so they drop the decimals. */
  tick: (value: number) => string;
  unit: "bytes" | "count";
}

/**
 * One chart per metric, one shown at a time: the units differ (bytes vs counts), and
 * sharing a chart would need two y axes, the easiest kind of chart to misread.
 */
const METRIC_SPECS: Record<Metric, MetricSpec> = {
  shares: {
    format: (value) => formatNumber(value, getLocale()),
    label: m.dashboard_trend_metric_shares,
    // Retrievable shares lead with the total behind them: the gap between the two
    // is what the sweep has not cleared yet.
    series: [
      { key: "liveShares", label: m.dashboard_trend_series_live_shares },
      { key: "shares", label: m.dashboard_trend_series_shares },
    ],
    tick: (value) => formatNumber(value, getLocale()),
    unit: "count",
  },
  storage: {
    format: formatBytes,
    label: m.dashboard_trend_metric_storage,
    series: [{ key: "storedBytes", label: m.dashboard_used_space }],
    tick: formatByteTick,
    unit: "bytes",
  },
  traffic: {
    caveat: m.dashboard_trend_caveat_traffic,
    format: formatBytes,
    label: m.dashboard_trend_metric_traffic,
    series: [{ key: "bytesServed", label: m.dashboard_trend_series_served }],
    tick: formatByteTick,
    unit: "bytes",
  },
};

function formatByteTick(value: number): string {
  const { value: amount, unit } = splitBytes(value);
  return `${Number(amount.toFixed(1))} ${unit}`;
}

/**
 * Under two days there is no trend: one point is just the current number, and the
 * strip above already shows it.
 */
const MIN_RECORDED_DAYS = 2;

/**
 * Instance figures over time, from `GET /admin/stats/history`.
 *
 * One point per day, the value at that day's last sweep; history starts on the day
 * this version was deployed. Before there is a line to draw, the section is one
 * sentence and takes no more room than that.
 */
export function TrendChart() {
  const [range, setRange] = useState<Range>(DEFAULT_RANGE);
  const [metric, setMetric] = useState<Metric>("storage");
  const history = useStatsHistory(range);
  const days = history.data?.data;
  const isEmpty = days !== undefined && days.length < MIN_RECORDED_DAYS;

  const handleRangeChange = (values: unknown[]) => {
    const next = RANGES.find((option) => String(option) === values.at(0));
    // Clicking the selected option again would select nothing; keep the current choice.
    if (next) {
      setRange(next);
    }
  };

  const handleMetricChange = (value: unknown) => {
    const next = METRICS.find((option) => option === value);
    if (next) {
      setMetric(next);
    }
  };

  return (
    <Section
      action={
        <div className="flex flex-wrap items-center gap-2">
          {!isEmpty && (
            <Tabs onValueChange={handleMetricChange} value={metric}>
              <TabsList
                aria-label={m.dashboard_trend_metric_label()}
                className="h-7! p-0.5"
              >
                {METRICS.map((option) => (
                  <TabsTrigger
                    className="px-2 text-xs"
                    key={option}
                    value={option}
                  >
                    {METRIC_SPECS[option].label()}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          )}
          <ToggleGroup
            aria-label={m.dashboard_trend_range_label()}
            onValueChange={handleRangeChange}
            size="sm"
            spacing={0}
            value={[String(range)]}
            variant="outline"
          >
            {RANGES.map((option) => (
              <ToggleGroupItem
                className="tabular-nums"
                key={option}
                value={String(option)}
              >
                {m.dashboard_trend_range_days({ days: option })}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      }
      title={m.dashboard_trend_title()}
    >
      {isEmpty && (
        <p className="text-muted-foreground text-sm">
          {m.dashboard_trend_empty()}
        </p>
      )}
      {history.isPending && <Skeleton className="h-64" />}
      {history.isError && (
        <LoadError>{m.dashboard_trend_load_error()}</LoadError>
      )}
      {days && !isEmpty && <TrendPlot days={days} metric={metric} />}
    </Section>
  );
}

function TrendPlot({
  days,
  metric,
}: {
  days: Parameters<typeof buildTrendPoints>[0];
  metric: Metric;
}) {
  const quotaBytes = useStats().data?.quota_bytes ?? null;
  const spec = METRIC_SPECS[metric];
  const { points, hasGaps } = buildTrendPoints(days);
  const [lead] = spec.series;
  const change = lead ? trendChange(points, lead.key) : null;
  const byteAxis =
    spec.unit === "bytes"
      ? byteTicks(
          Math.max(
            ...points.flatMap((point) =>
              spec.series.map((series) => point[series.key] ?? 0)
            )
          )
        )
      : undefined;

  // The lead series gets the accent color and the rest are grey: the design system's
  // `--chart-*` is a grey scale and cannot serve as categorical colors.
  const chartConfig: ChartConfig = Object.fromEntries(
    spec.series.map((series, index) => [
      series.key,
      {
        color: index === 0 ? CHART_LEAD : "var(--muted-foreground)",
        label: series.label(),
      },
    ])
  );

  // Dates are UTC days and are formatted in UTC; otherwise the western
  // hemisphere sees the day before.
  const dayFormatter = new Intl.DateTimeFormat(getLocale(), {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  const formatDay = (value: string) =>
    dayFormatter.format(new Date(`${value}T00:00:00Z`));

  return (
    <div className="flex flex-col gap-2">
      <ChartContainer className="aspect-auto h-64 w-full" config={chartConfig}>
        <AreaChart
          data={points}
          margin={{ bottom: 0, left: 0, right: 4, top: 8 }}
        >
          <CartesianGrid
            stroke="var(--border)"
            strokeDasharray="2 4"
            vertical={false}
          />
          <XAxis
            axisLine={{ stroke: "var(--border)" }}
            dataKey="date"
            minTickGap={32}
            tickFormatter={formatDay}
            tickLine={false}
            tickMargin={8}
          />
          <YAxis
            allowDecimals={false}
            axisLine={false}
            domain={byteAxis ? [0, byteAxis.at(-1) ?? 0] : undefined}
            tickCount={5}
            tickFormatter={spec.tick}
            tickLine={false}
            ticks={byteAxis}
            width={60}
          />
          {metric === "storage" && quotaBytes !== null && (
            <ReferenceLine
              label={{
                fill: "var(--muted-foreground)",
                fontSize: 11,
                position: "insideTopRight",
                value: m.dashboard_trend_quota_line(),
              }}
              stroke="var(--muted-foreground)"
              strokeDasharray="4 4"
              y={quotaBytes}
            />
          )}
          <ChartTooltip
            content={
              <ChartTooltipContent
                formatter={(value, name) =>
                  `${chartConfig[String(name)]?.label ?? name}  ${spec.format(Number(value))}`
                }
                labelFormatter={(_label, payload) =>
                  formatDay(String(payload.at(0)?.payload?.date ?? ""))
                }
              />
            }
          />
          {spec.series.length > 1 && (
            <ChartLegend content={<ChartLegendContent />} />
          )}
          {/* Background series first, so the lead is drawn on top. */}
          {spec.series.toReversed().map((series) => (
            <Area
              activeDot={{ r: 3.5, strokeWidth: 2 }}
              connectNulls={false}
              dataKey={series.key}
              fill={
                series.key === lead?.key ? `var(--color-${series.key})` : "none"
              }
              fillOpacity={0.06}
              isAnimationActive={false}
              key={series.key}
              stroke={`var(--color-${series.key})`}
              strokeDasharray={series.key === lead?.key ? undefined : "4 4"}
              strokeWidth={1.75}
              type="linear"
            />
          ))}
        </AreaChart>
      </ChartContainer>
      <div className="flex flex-col gap-0.5 text-muted-foreground text-xs tabular-nums">
        {change && (
          <p>
            {change.delta >= 0
              ? m.dashboard_trend_grew({
                  amount: spec.format(change.delta),
                  days: change.days,
                })
              : m.dashboard_trend_shrank({
                  amount: spec.format(-change.delta),
                  days: change.days,
                })}
          </p>
        )}
        {spec.caveat && <p>{spec.caveat()}</p>}
        {hasGaps && <p>{m.dashboard_trend_gap_note()}</p>}
      </div>
    </div>
  );
}
