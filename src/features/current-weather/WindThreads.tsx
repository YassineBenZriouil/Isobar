import { lazy, Suspense, useSyncExternalStore } from "react";
import type { CurrentConditions } from "@/services/weather/models";
import { windToThreads } from "./windToThreads";

// Its own chunk: the WebGL code loads only when the Today hero renders on a WebGL2 browser.
const Threads = lazy(() => import("@/components/reactbits/Threads"));

/** The YBZ `md` breakpoint (48rem); media queries cannot read the token. */
const MD_QUERY = "(min-width: 48rem)";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeTo(query: string) {
  return (onChange: () => void): (() => void) => {
    if (typeof window.matchMedia !== "function") return () => undefined;
    const list = window.matchMedia(query);
    list.addEventListener("change", onChange);
    return () => {
      list.removeEventListener("change", onChange);
    };
  };
}

const subscribeMd = subscribeTo(MD_QUERY);
const subscribeReducedMotion = subscribeTo(REDUCED_MOTION_QUERY);
const matches = (query: string) => typeof window.matchMedia === "function" && window.matchMedia(query).matches;

const hasWebGL2 = () => typeof window !== "undefined" && "WebGL2RenderingContext" in window;

/**
 * Reads the ink token the lines are drawn in (`--c-text-1`), the same token-in-JS pattern as
 * the map palette. Re-read whenever `<html>`'s class changes, which is how the theme store
 * switches themes (`.light`), so the lines follow the theme without a reload. Watching the
 * class rather than `useTheme().effectiveTheme` also covers the first paint, before
 * `startThemeSync` (an effect in AppProviders) has applied the stored theme.
 */
function subscribeRootClass(onChange: () => void): () => void {
  if (typeof MutationObserver === "undefined") return () => undefined;
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => {
    observer.disconnect();
  };
}

function readInk(): string {
  return getComputedStyle(document.documentElement).getPropertyValue("--c-text-1").trim();
}

/**
 * Masks the lines away from where the hero's text sits, so the muted labels keep 4.5:1 against
 * every pixel behind them (a visible line under 4.86:1 grey text would drop it to about 3:1).
 * Phones: the text column fills the left, so the threads live in the right-hand edge. From
 * `md`: the reading sits left and the wind block bottom-right, so the threads take the open
 * middle and top-right.
 */
const TEXT_KEEP_OUT = [
  "[mask-image:linear-gradient(to_right,transparent_68%,black_96%)]",
  "md:[mask-image:linear-gradient(to_right,transparent_22%,black_45%),radial-gradient(ellipse_60%_60%_at_100%_100%,transparent_60%,black_100%)]",
  "md:[mask-composite:intersect]",
].join(" ");

export interface WindThreadsProps {
  current: Pick<CurrentConditions, "windSpeed" | "windDirection" | "windGusts">;
}

/**
 * The Today hero's signature: React Bits Threads drawn behind the card, flowing the way the
 * wind blows, drifting with its speed and fraying with its gusts. Decorative only: the wind is
 * stated in text on the card, so this is hidden from assistive tech and takes no input.
 */
export function WindThreads({ current }: WindThreadsProps) {
  const desktop = useSyncExternalStore(subscribeMd, () => matches(MD_QUERY), () => true);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    () => matches(REDUCED_MOTION_QUERY),
    () => false,
  );
  const ink = useSyncExternalStore(subscribeRootClass, readInk, () => "");

  if (!hasWebGL2() || ink === "") return null;

  const props = windToThreads(current, { phone: !desktop, reducedMotion });

  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 -z-10 ${TEXT_KEEP_OUT}`}>
      <Suspense fallback={null}>
        <Threads {...props} color={ink} enableMouseInteraction={false} />
      </Suspense>
    </div>
  );
}
