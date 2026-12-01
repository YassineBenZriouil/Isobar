import { useMemo } from "react";
import { Card } from "@/components/ui";
import type { AirQualityBundle, ForecastBundle } from "@/services/weather/models";
import type { Preferences } from "@/stores/preferences";
import { deriveInsights } from "./rules";

export interface InsightsCardProps {
  forecast: ForecastBundle;
  /** Optional: adds the air-quality rule when present. */
  airQuality?: AirQualityBundle | null;
  /** Epoch ms, from the page's clock. */
  now: number;
  preferences: Preferences;
  className?: string;
}

/** Plain statements derived from the forecast by fixed rules (see rules.ts). */
export function InsightsCard({ forecast, airQuality, now, preferences, className }: InsightsCardProps) {
  const insights = useMemo(
    () => deriveInsights(forecast, airQuality, { now, timezone: forecast.timezone, preferences }),
    [forecast, airQuality, now, preferences],
  );

  return (
    <Card label="Coming up" className={className}>
      {insights.length === 0 ? (
        <p className="text-body text-text-muted">Nothing stands out in the forecast for the next 12 hours.</p>
      ) : (
        <ul className="flex flex-col gap-stack-lg">
          {insights.map((insight) => (
            <li key={insight.id} className="min-w-0">
              <p className="text-title text-text-primary tabular-nums">{insight.title}</p>
              <p className="mt-stack-xs text-body text-text-muted tabular-nums">{insight.detail}</p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
