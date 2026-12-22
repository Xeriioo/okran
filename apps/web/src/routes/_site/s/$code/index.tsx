import { createFileRoute } from "@tanstack/react-router";
import { MotionConfig } from "motion/react";

import { GlassBackground } from "@/components/glass-background";
import { ShareView } from "@/routes/_site/s/$code/-components/share-view";

export const Route = createFileRoute("/_site/s/$code/")({
  component: RouteComponent,
});

function RouteComponent() {
  const { code } = Route.useParams();

  return (
    <MotionConfig reducedMotion="user">
      <GlassBackground />
      <div className="flex min-h-svh flex-col items-center justify-center px-4 pt-20 pb-[max(2rem,env(safe-area-inset-bottom))]">
        <ShareView code={code} />
      </div>
    </MotionConfig>
  );
}
