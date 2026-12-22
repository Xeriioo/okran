import { Button } from "@tessera/ui/components/button";
import { cn } from "@tessera/ui/lib/utils";
import { AnimatePresence, motion } from "motion/react";

/**
 * The main action of a panel, sized for a thumb. When `label` changes (preparing,
 * started) the old one gives way to the new, so the button is seen to answer.
 */
export function PanelButton({
  className,
  icon,
  label,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "children"> & {
  icon?: React.ReactNode;
  label: string;
}) {
  return (
    <Button
      className={cn(
        "h-12 w-full rounded-[0.875rem] text-base [&_svg:not([class*='size-'])]:size-4.5",
        className
      )}
      type="button"
      {...props}
    >
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-2"
          exit={{ opacity: 0, y: -8 }}
          initial={{ opacity: 0, y: 8 }}
          key={label}
          transition={{ duration: 0.18, ease: "easeOut" }}
        >
          {icon}
          {label}
        </motion.span>
      </AnimatePresence>
    </Button>
  );
}
