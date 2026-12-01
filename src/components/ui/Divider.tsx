import { cn } from "@/lib/cn";

/** 1px hairline in border-subtle. */
export function Divider({ className }: { className?: string }) {
  return <div role="separator" className={cn("h-px w-full bg-border-subtle", className)} />;
}
