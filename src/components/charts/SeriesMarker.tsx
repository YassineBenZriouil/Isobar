import type { SeriesMarkerShape } from "./series";

export interface SeriesMarkerProps {
  shape: SeriesMarkerShape;
  cx?: number | null;
  cy?: number | null;
  /** Half the marker's width, in px. */
  r?: number;
}

/**
 * The per-series marker shape (second cue after stroke style). Drawn in `currentColor`,
 * so it takes the series' grey from the line's class. Hollow markers are filled with
 * the card surface so the line does not show through.
 */
export function SeriesMarker({ shape, cx, cy, r = 3.5 }: SeriesMarkerProps) {
  if (cx == null || cy == null || !Number.isFinite(cx) || !Number.isFinite(cy)) return null;
  const solid = { fill: "currentColor", stroke: "none" };
  switch (shape) {
    case "circle":
      return <circle cx={cx} cy={cy} r={r} style={solid} />;
    case "circle-hollow":
      return (
        <circle
          cx={cx}
          cy={cy}
          r={r}
          strokeWidth={1.5}
          style={{ fill: "var(--ybz-color-surface-card)", stroke: "currentColor" }}
        />
      );
    case "square":
      return <rect x={cx - r} y={cy - r} width={r * 2} height={r * 2} style={solid} />;
    case "triangle":
      return <path d={`M${cx} ${cy - r * 1.15}L${cx + r * 1.1} ${cy + r * 0.85}H${cx - r * 1.1}Z`} style={solid} />;
  }
}
