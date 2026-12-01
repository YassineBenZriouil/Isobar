/** First focusable element: jumps past the navigation to the main content. */
export function SkipLink({ targetId = "main" }: { targetId?: string }) {
  return (
    <a
      href={`#${targetId}`}
      className={
        "sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-[max(1rem,env(safe-area-inset-top))] " +
        "focus:z-(--ybz-z-palette) focus:bg-surface-card focus:text-text-primary focus:text-button " +
        "focus:border focus:border-border-default focus:rounded-control focus:px-4 focus:py-3"
      }
    >
      Skip to content
    </a>
  );
}
