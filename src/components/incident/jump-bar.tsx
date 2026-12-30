import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** The blocks of the incident page, by element ID, in the order they stack on a narrow screen. */
const SECTIONS = [
  ["s-summary", "Summary"],
  ["s-actions", "Actions"],
  ["s-attempts", "Fixes tried"],
  ["s-updates", "Updates"],
  ["s-timeline", "Timeline"],
] as const;

/** Sticky links to the blocks, where the incident page is a single column. */
export function JumpBar() {
  return (
    <nav
      aria-label="Jump to section"
      className="sticky top-0 z-10 -mx-4 flex flex-wrap gap-1 bg-background px-4 py-2 min-[960px]:hidden"
    >
      {/* On the narrowest phones a two-word label wraps, and with a wide font the links take a
          second row, so that no link is left off screen. */}
      {SECTIONS.map(([id, label]) => (
        <a
          key={id}
          href={`#${id}`}
          className={cn(
            buttonVariants(),
            "grow px-1 text-center leading-tight max-sm:px-0 max-sm:text-[13px] max-[359px]:w-min",
          )}
        >
          {label}
        </a>
      ))}
    </nav>
  );
}
