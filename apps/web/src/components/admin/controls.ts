import { cn } from "@tessera/ui/lib/utils";

/**
 * The console's in-page controls, in the shape of the site's panels: the corners of a
 * tile, so a button beside one belongs to it. Dialogs keep the plain sizes.
 */

/** A page's or section's main action. */
export const ACTION =
  "h-8.5 rounded-[0.8125rem] px-3 pointer-coarse:h-10 [&_svg]:size-4";

/** Everything else on a panel: outlined, in the secondary ink. */
export const CHIP =
  "h-8.5 rounded-[0.8125rem] px-3 font-normal text-muted-foreground text-sm pointer-coarse:h-10 [&_svg]:size-4";

/** A row's icon button. */
export const ROW_BUTTON =
  "size-9 shrink-0 rounded-full text-muted-foreground hover:text-foreground pointer-coarse:size-11 [&_svg:not([class*='size-'])]:size-4.5";

/** On whatever holds inputs and menus: gives them all the height and corners of `CHIP`. */
export const FIELDS = cn(
  "[&_[data-slot=input]]:h-8.5 [&_[data-slot=input]]:rounded-[0.8125rem] [&_[data-slot=input]]:px-3 [&_[data-slot=input]]:pointer-coarse:h-10",
  "[&_[data-slot=select-trigger]]:h-8.5 [&_[data-slot=select-trigger]]:rounded-[0.8125rem] [&_[data-slot=select-trigger]]:px-3 [&_[data-slot=select-trigger]]:pointer-coarse:h-10",
  "[&_[data-slot=textarea]]:rounded-[0.8125rem] [&_[data-slot=textarea]]:px-3 [&_[data-slot=textarea]]:py-2"
);
