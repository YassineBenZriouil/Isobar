/**
 * Series encoding from the YBZ data-visualisation spec: grey level AND stroke style AND
 * marker shape, never hue. At most four series; beyond that use small multiples.
 *
 * SVG presentation attributes cannot read CSS variables, so lines are drawn with
 * `stroke="currentColor"` and the grey comes from a Tailwind text-colour class on the
 * series' layer.
 */
export type SeriesIndex = 0 | 1 | 2 | 3;
export type SeriesMarkerShape = "circle" | "circle-hollow" | "square" | "triangle";

export interface SeriesStyle {
  /** Tailwind text colour class; the line, fill and marker use `currentColor`. */
  colorClass: string;
  /** CSS variable for the same grey, for `style` props. */
  colorVar: string;
  strokeDasharray: string | undefined;
  strokeLinecap: "round" | "butt";
  marker: SeriesMarkerShape;
}

export const SERIES_STYLES: readonly [SeriesStyle, SeriesStyle, SeriesStyle, SeriesStyle] = [
  {
    colorClass: "text-text-primary",
    colorVar: "var(--ybz-color-text-primary)",
    strokeDasharray: undefined,
    strokeLinecap: "round",
    marker: "circle",
  },
  {
    colorClass: "text-text-secondary",
    colorVar: "var(--ybz-color-text-secondary)",
    strokeDasharray: "4 3",
    strokeLinecap: "butt",
    marker: "circle-hollow",
  },
  {
    colorClass: "text-text-muted",
    colorVar: "var(--ybz-color-text-muted)",
    strokeDasharray: "1 3",
    strokeLinecap: "round",
    marker: "square",
  },
  {
    // text-ghost is below 3:1 in light: prefer small multiples for a 4th series there.
    colorClass: "text-text-ghost",
    colorVar: "var(--ybz-color-text-ghost)",
    strokeDasharray: "6 4",
    strokeLinecap: "butt",
    marker: "triangle",
  },
];

/** Line width: 1.5px, 2px for the highlighted series. */
export function seriesStrokeWidth(highlight = false): number {
  return highlight ? 2 : 1.5;
}

/** Area fills are at most 8% of the series colour. */
export const AREA_FILL_OPACITY = 0.08;
