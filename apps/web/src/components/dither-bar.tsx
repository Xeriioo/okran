/** A thin bar whose leading end breaks up into dots, like the surface above it. */
export function DitherBar({
  fraction,
  name,
}: {
  fraction: number;
  name: string;
}) {
  return (
    <div className="relative my-1.5 h-1 overflow-hidden rounded-full bg-tile">
      <progress
        aria-label={name}
        className="sr-only"
        max={100}
        value={Math.floor(fraction * 100)}
      />
      <div
        className="absolute inset-0 transition-transform duration-300 ease-out"
        style={{ transform: `translateX(${(fraction - 1) * 100}%)` }}
      >
        <div className="absolute inset-y-0 right-6 left-0 bg-foreground" />
        <div
          className="absolute inset-y-0 right-3 w-3 bg-foreground"
          style={{
            mask: "conic-gradient(#000 25%, #0000 0 50%, #000 0 75%, #0000 0) 0 0 / 4px 4px",
          }}
        />
        <div
          className="absolute inset-y-0 right-0 w-3 bg-foreground"
          style={{ mask: "conic-gradient(#000 25%, #0000 0) 0 0 / 4px 4px" }}
        />
      </div>
    </div>
  );
}
