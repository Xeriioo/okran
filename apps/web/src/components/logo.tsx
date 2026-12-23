import { cn } from "@okran/ui/lib/utils";

/**
 * A sun over the sea of dots: an O, lit from above, thinning out below the
 * horizon the way a share does. This is the drawing for small sizes, two rows of
 * larger dots; icons of 48 pixels and up have three.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <svg
      className={cn("fill-foreground", className)}
      viewBox="0 0 512 512"
      xmlns="http://www.w3.org/2000/svg"
    >
      <title>Okran</title>
      <path d="M48 256a208 208 0 0 1 416 0Z" />
      <circle cx="88" cy="328" r="40" />
      <circle cx="200" cy="328" r="40" />
      <circle cx="312" cy="328" r="40" />
      <circle cx="424" cy="328" r="40" />
      <circle cx="152" cy="420" r="30" />
      <circle cx="256" cy="420" r="30" />
      <circle cx="360" cy="420" r="30" />
    </svg>
  );
}
