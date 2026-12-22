/**
 * The console's few colours, each mixed into the ink of the current palette. The raw
 * tokens are made for buttons and small error text; drawn as a bar, an icon or a
 * chart line they shout over the numbers they are there to support.
 */

/** Something is broken now, or a limit is nearly reached. */
export const ALERT_TEXT =
  "text-[color-mix(in_oklch,var(--destructive)_72%,var(--foreground))]";

/**
 * A switch that is on, in ink. A settings page holds many of them, and a column of
 * accent-coloured switches would outshout the Save button.
 */
export const INK_SWITCH =
  "data-checked:bg-foreground/85 [&>[data-slot=switch-thumb]]:data-checked:bg-background";

/** The line that matters in a chart: the accent, calmed down. */
export const CHART_LEAD =
  "color-mix(in oklch, var(--sidebar-primary) 68%, var(--foreground))";
