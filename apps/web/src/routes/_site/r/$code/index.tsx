import { createFileRoute } from "@tanstack/react-router";
import { MotionConfig } from "motion/react";

import { RequestView } from "./-components/request-view";

export const Route = createFileRoute("/_site/r/$code/")({
  component: RouteComponent,
});

function RouteComponent() {
  const { code } = Route.useParams();

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-svh flex-col items-center justify-center px-4 pt-20 pb-[max(2rem,env(safe-area-inset-bottom))]">
        <RequestView code={code} key={code} />
      </div>
    </MotionConfig>
  );
}
