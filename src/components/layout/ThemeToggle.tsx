import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/stores";
import { cn } from "@/lib/cn";

/**
 * Sidebar footer row. The label names the mode you switch to ("Light mode" while dark),
 * and pressing it cycles dark and light only, per the YBZ theme-switching pattern.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { effectiveTheme, toggleTheme } = useTheme();
  const target = effectiveTheme === "dark" ? "Light mode" : "Dark mode";
  const Icon = effectiveTheme === "dark" ? Sun : Moon;
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={cn(
        "flex w-full items-center gap-2.5 px-3 py-[0.55rem] rounded-tab text-left",
        "text-[0.8rem] tracking-ui text-text-muted hover:bg-state-hover hover:text-text-secondary active:bg-state-active",
        "transition-colors duration-(--ybz-motion-duration-hover) ease-standard",
        "focus-visible:bg-state-hover focus-visible:outline-offset-[-2px]",
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-icon-sm shrink-0 text-text-ghost" strokeWidth={1.75} />
      <span>{target}</span>
    </button>
  );
}
