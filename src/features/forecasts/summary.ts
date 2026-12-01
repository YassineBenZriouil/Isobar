import { formatPercent, formatTemperature, formatTime } from "@/lib/format";
import type { HourlyPoint } from "@/services/weather/models";
import type { Preferences } from "@/stores/preferences";

function extreme(
  points: readonly HourlyPoint[],
  pick: (point: HourlyPoint) => number | null,
  better: (a: number, b: number) => boolean,
): { point: HourlyPoint; value: number } | null {
  let best: { point: HourlyPoint; value: number } | null = null;
  for (const point of points) {
    const value = pick(point);
    if (value === null || !Number.isFinite(value)) continue;
    if (best === null || better(value, best.value)) best = { point, value };
  }
  return best;
}

/**
 * One- or two-sentence text alternative for the hourly chart: the temperature range with
 * the hours of the low and high, then the highest chance of precipitation.
 */
export function hourlySummary(
  points: readonly HourlyPoint[],
  timezone: string,
  preferences: Preferences,
): string {
  const hours = points.length;
  const time = (epoch: number) => formatTime(epoch, timezone, preferences);
  const low = extreme(points, (p) => p.temperature, (a, b) => a < b);
  const high = extreme(points, (p) => p.temperature, (a, b) => a > b);
  const wettest = extreme(points, (p) => p.precipitationProbability, (a, b) => a > b);

  const sentences: string[] = [];
  if (low === null || high === null) {
    sentences.push(`No temperature data for the next ${hours} hours.`);
  } else {
    sentences.push(
      `Over the next ${hours} hours the temperature ranges from ${formatTemperature(low.value, preferences)} at ${time(low.point.time)} to ${formatTemperature(high.value, preferences)} at ${time(high.point.time)}.`,
    );
  }
  if (wettest !== null) {
    sentences.push(
      wettest.value === 0
        ? "Chance of precipitation stays at 0% throughout."
        : `Highest chance of precipitation ${formatPercent(wettest.value)} at ${time(wettest.point.time)}.`,
    );
  }
  return sentences.join(" ");
}
