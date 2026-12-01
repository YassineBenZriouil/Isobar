import { useId } from "react";
import { cn } from "@/lib/cn";

/*
 * The Isobar mark: nested closed contour loops around a low, set off-centre like a pressure
 * system on a synoptic chart. Drawn on the 24-unit grid inside 2–22, round caps and joins,
 * `currentColor`, no fill. Construction and rules are in docs/brand.md; the standalone
 * favicon (public/favicon.svg) carries the same compact paths.
 *
 * - `full`: three loops at 1.5 units. For 24px and up.
 * - `compact`: two loops at 1.75 units plus the centre dot. For 16–23px, where three loops
 *   run together.
 */
const FULL = {
  strokeWidth: 1.5,
  loops: [
    "M11.94 11.23C12.07 11.42 12.17 11.65 12.2 11.88C12.24 12.11 12.22 12.37 12.16 12.61C12.09 12.85 11.96 13.1 11.8 13.32C11.65 13.53 11.44 13.73 11.22 13.88C11 14.04 10.74 14.17 10.49 14.24C10.23 14.31 9.95 14.35 9.7 14.33C9.46 14.31 9.2 14.23 9 14.12C8.79 14.01 8.61 13.84 8.48 13.65C8.36 13.46 8.27 13.23 8.24 13C8.2 12.77 8.22 12.51 8.28 12.27C8.34 12.03 8.46 11.78 8.61 11.56C8.76 11.35 8.97 11.14 9.19 10.99C9.41 10.83 9.68 10.71 9.93 10.64C10.19 10.57 10.46 10.55 10.71 10.57C10.96 10.59 11.21 10.67 11.41 10.78C11.62 10.89 11.8 11.05 11.94 11.23Z",
    "M15.44 8.84C15.85 9.32 16.18 9.97 16.28 10.62C16.37 11.26 16.25 12.04 16.01 12.7C15.78 13.36 15.32 14.01 14.86 14.56C14.39 15.1 13.82 15.58 13.23 15.97C12.64 16.36 11.98 16.71 11.32 16.91C10.66 17.12 9.92 17.25 9.27 17.21C8.61 17.17 7.92 16.97 7.4 16.67C6.87 16.36 6.42 15.88 6.11 15.38C5.8 14.87 5.62 14.26 5.53 13.66C5.45 13.07 5.48 12.41 5.62 11.79C5.76 11.17 6.02 10.49 6.39 9.92C6.77 9.35 7.31 8.77 7.89 8.36C8.47 7.95 9.2 7.63 9.87 7.45C10.54 7.27 11.26 7.24 11.93 7.29C12.59 7.33 13.26 7.48 13.84 7.74C14.43 8 15.04 8.36 15.44 8.84Z",
    "M19.47 6.08C20.23 6.87 20.9 8.02 21.05 9.14C21.2 10.26 20.87 11.68 20.38 12.8C19.89 13.92 18.95 14.98 18.1 15.86C17.25 16.73 16.26 17.42 15.28 18.04C14.3 18.66 13.27 19.21 12.2 19.56C11.13 19.91 9.92 20.19 8.85 20.14C7.78 20.09 6.63 19.77 5.78 19.26C4.94 18.75 4.24 17.9 3.77 17.07C3.3 16.24 3.07 15.24 2.95 14.28C2.83 13.31 2.85 12.29 3.05 11.28C3.26 10.28 3.59 9.17 4.18 8.23C4.77 7.28 5.64 6.3 6.58 5.62C7.52 4.94 8.73 4.44 9.83 4.15C10.94 3.85 12.1 3.81 13.21 3.86C14.32 3.91 15.45 4.06 16.49 4.43C17.54 4.8 18.71 5.29 19.47 6.08Z",
  ],
  dot: null,
} as const;

const COMPACT = {
  strokeWidth: 1.75,
  loops: [
    "M14.75 9.34C15.1 9.76 15.39 10.32 15.47 10.88C15.56 11.44 15.46 12.12 15.25 12.69C15.05 13.26 14.66 13.84 14.26 14.32C13.85 14.79 13.35 15.21 12.84 15.56C12.32 15.9 11.75 16.2 11.17 16.38C10.6 16.57 9.95 16.68 9.37 16.65C8.8 16.61 8.19 16.44 7.73 16.17C7.27 15.91 6.87 15.48 6.6 15.04C6.33 14.6 6.17 14.06 6.1 13.54C6.03 13.02 6.05 12.44 6.17 11.9C6.3 11.35 6.52 10.76 6.85 10.26C7.19 9.76 7.66 9.25 8.17 8.89C8.68 8.53 9.31 8.25 9.9 8.1C10.49 7.95 11.12 7.92 11.7 7.96C12.28 8.01 12.86 8.14 13.37 8.37C13.87 8.6 14.4 8.92 14.75 9.34Z",
    "M19.36 6.16C20.11 6.94 20.77 8.08 20.93 9.18C21.08 10.29 20.75 11.69 20.27 12.79C19.78 13.89 18.86 14.94 18.02 15.8C17.18 16.66 16.2 17.35 15.23 17.96C14.26 18.57 13.26 19.11 12.2 19.46C11.14 19.8 9.95 20.08 8.9 20.03C7.84 19.98 6.71 19.66 5.87 19.16C5.03 18.65 4.35 17.82 3.88 17C3.42 16.18 3.19 15.2 3.07 14.25C2.96 13.29 2.97 12.29 3.17 11.29C3.38 10.3 3.71 9.21 4.29 8.28C4.87 7.35 5.73 6.38 6.65 5.71C7.58 5.03 8.77 4.54 9.86 4.25C10.95 3.97 12.1 3.93 13.2 3.97C14.29 4.02 15.4 4.17 16.43 4.53C17.46 4.9 18.62 5.39 19.36 6.16Z",
  ],
  dot: { cx: 10.19, cy: 12.46, r: 1.5 },
} as const;

export type IsobarMarkVariant = "full" | "compact";

export interface IsobarMarkProps {
  /** Rendered width and height in px. Default 24. */
  size?: number;
  /** Defaults to `compact` below 24px and `full` from 24px. */
  variant?: IsobarMarkVariant;
  /** Accessible name. Without it the mark is decorative and hidden from assistive tech. */
  title?: string;
  className?: string;
}

/** The Isobar mark in `currentColor`: it takes the colour of the text around it. */
export function IsobarMark({ size = 24, variant, title, className }: IsobarMarkProps) {
  const titleId = useId();
  const art = (variant ?? (size < 24 ? "compact" : "full")) === "full" ? FULL : COMPACT;
  const labelled = title !== undefined && title !== "";
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={art.strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("shrink-0", className)}
      {...(labelled ? { role: "img", "aria-labelledby": titleId } : { "aria-hidden": true, focusable: false })}
    >
      {labelled && <title id={titleId}>{title}</title>}
      {art.loops.map((d) => (
        <path key={d} d={d} />
      ))}
      {art.dot !== null && <circle cx={art.dot.cx} cy={art.dot.cy} r={art.dot.r} fill="currentColor" stroke="none" />}
    </svg>
  );
}

export interface IsobarLogoProps {
  /** Sets the lockup size through a YBZ type role. Default `text-heading` (1.5rem). */
  className?: string;
}

/**
 * Mark plus the lowercase wordmark "isobar" in the system font, weight 600, display
 * tracking. The mark is sized in em, so the type role in `className` scales both. The
 * wordmark is real text, so the lockup's accessible name is "isobar".
 */
export function IsobarLogo({ className }: IsobarLogoProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-[0.35em] text-heading font-semibold tracking-display leading-none text-text-primary",
        className,
      )}
    >
      <IsobarMark variant="full" className="size-[1.3em]" />
      <span>isobar</span>
    </span>
  );
}
