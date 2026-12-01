import { LoadingNotice, Skeleton } from "@/components/ui";

/** Shown while a lazily loaded page (the map) downloads. Static, no shimmer. */
export function RouteFallback({ label = "Loading page…" }: { label?: string }) {
  return (
    <div className="flex w-full flex-1 flex-col gap-stack-lg pt-panel-top-mobile px-panel-x-mobile pb-panel-bottom-mobile md:pt-panel-top md:px-panel-x">
      <LoadingNotice>{label}</LoadingNotice>
      <Skeleton className="min-h-60 w-full flex-1 rounded-card-mobile md:rounded-card" />
    </div>
  );
}
