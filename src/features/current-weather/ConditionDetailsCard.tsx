import { Card } from "@/components/ui";
import { StatGrid, type Stat } from "@/features/forecasts/StatGrid";
import { uvCategory } from "@/features/forecasts/forecastMath";
import {
  formatDistance,
  formatDuration,
  formatNumber,
  formatPercent,
  formatPressure,
  formatTime,
} from "@/lib/format";
import type { CurrentConditions, DailyPoint } from "@/services/weather/models";
import type { Preferences } from "@/stores/preferences";

export interface ConditionDetailsCardProps {
  current: CurrentConditions;
  today: DailyPoint | undefined;
  timezone: string;
  preferences: Preferences;
}

/** Secondary readings, all at the same weight: humidity, pressure, visibility, cloud, UV, sun. */
export function ConditionDetailsCard({ current, today, timezone, preferences }: ConditionDetailsCardProps) {
  const uv = formatNumber(current.uvIndex);
  const category = uvCategory(current.uvIndex);
  const stats: Stat[] = [
    { label: "Humidity", value: formatPercent(current.humidity) },
    { label: "Pressure", value: formatPressure(current.pressure, preferences) },
    { label: "Visibility", value: formatDistance(current.visibility, preferences) },
    { label: "Cloud cover", value: formatPercent(current.cloudCover) },
    { label: "UV index", value: uv, ...(category !== null ? { note: category } : {}) },
    { label: "Daylight", value: formatDuration(today?.daylightDuration ?? null) },
    { label: "Sunrise", value: formatTime(today?.sunrise ?? null, timezone, preferences) },
    { label: "Sunset", value: formatTime(today?.sunset ?? null, timezone, preferences) },
  ];
  return (
    <Card label="Details">
      <StatGrid stats={stats} className="sm:grid-cols-4 lg:grid-cols-2" />
    </Card>
  );
}
