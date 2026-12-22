import { Panel, PanelTop, PanelHeading, PanelBase } from "@/components/panel";
import { TileHero } from "@/routes/_site/-components/file-tile";
import type { TileMark } from "@/routes/_site/-components/file-tile";

/** A share page that has something to say instead of content to show. */
export function StatusCard({
  action,
  description,
  mark,
  title,
}: {
  action?: React.ReactNode;
  description: string;
  mark: TileMark;
  title: string;
}) {
  return (
    <Panel>
      <PanelTop>
        <TileHero mark={mark} />
        <PanelHeading title={title}>
          <p className="text-pretty">{description}</p>
        </PanelHeading>
      </PanelTop>
      {action && <PanelBase>{action}</PanelBase>}
    </Panel>
  );
}
