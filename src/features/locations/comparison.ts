import { convertTemperature, type TemperatureUnit } from "@/lib/units";
import type { ForecastBundle } from "@/services/weather/models";

export const MIN_COMPARE = 2;
export const MAX_COMPARE = 4;

export interface ToggleResult {
  selected: string[];
  /** True when the id could not be added because the selection is full. */
  limited: boolean;
}

/** Adds or removes `id`, keeping selection order and the 4-place limit. */
export function toggleComparison(selected: readonly string[], id: string, max = MAX_COMPARE): ToggleResult {
  if (selected.includes(id)) return { selected: selected.filter((item) => item !== id), limited: false };
  if (selected.length >= max) return { selected: [...selected], limited: true };
  return { selected: [...selected, id], limited: false };
}

/** Drops ids that are no longer candidates (removed places, cleared recents). */
export function pruneComparison(selected: readonly string[], candidateIds: readonly string[]): string[] {
  const available = new Set(candidateIds);
  return selected.filter((id) => available.has(id)).slice(0, MAX_COMPARE);
}

export function canCompare(selected: readonly string[]): boolean {
  return selected.length >= MIN_COMPARE && selected.length <= MAX_COMPARE;
}

export const CHART_HOURS = 24;

export interface ChartRow {
  hour: number;
  [key: `s${number}`]: number | null;
}

/** Rows keyed by hours from now; one numeric field per series, in the user's unit. */
export function buildChartRows(
  bundles: readonly (ForecastBundle | undefined)[],
  unit: TemperatureUnit,
  hours = CHART_HOURS,
): ChartRow[] {
  const rows: ChartRow[] = [];
  for (let hour = 0; hour <= hours; hour += 1) {
    const row: ChartRow = { hour };
    bundles.forEach((bundle, index) => {
      const point = bundle?.hourly[hour];
      row[`s${index}`] = point ? convertTemperature(point.temperature, unit) : null;
    });
    rows.push(row);
  }
  return rows;
}

