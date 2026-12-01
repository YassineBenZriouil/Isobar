import { Card, DataRow, Meter, SegmentedControl } from "@/components/ui";
import { formatNumber, NOT_AVAILABLE } from "@/lib/format";
import type { AqiReading, AqiStandard, PollenId } from "@/services/weather/models";
import {
  POLLEN_TYPES,
  pollenLevel,
  STANDARD_NAMES,
  STANDARD_SCALES,
  STANDARD_SHORT_NAMES,
  uvCategory,
  UV_METER_MAX,
} from "./airQuality";

const STANDARD_OPTIONS = [
  { value: "european", label: "European" },
  { value: "us", label: "US" },
] as const satisfies readonly { value: AqiStandard; label: string }[];

export function IndexCard({
  reading,
  readingTime,
  standard,
  onStandardChange,
}: {
  reading: AqiReading;
  /** Local clock time of the model hour the reading is for, e.g. "11:00". */
  readingTime: string;
  standard: AqiStandard;
  onStandardChange: (standard: AqiStandard) => void;
}) {
  const value = formatNumber(reading.value);
  return (
    <Card label="Index" actions={<p className="text-caption text-text-muted tabular-nums">Reading for {readingTime}</p>}>
      <SegmentedControl<AqiStandard>
        label="Air quality index standard"
        options={STANDARD_OPTIONS}
        value={standard}
        onChange={onStandardChange}
        className="mb-4"
      />
      {reading.value === null ? (
        <p className="text-body text-text-muted">The {STANDARD_SHORT_NAMES[standard]} has no value for this place at the moment.</p>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-display-mobile md:text-display text-text-primary tabular-nums">{value}</p>
            {reading.category !== null && (
              <p className="text-value text-text-secondary text-right">{reading.category}</p>
            )}
          </div>
          <Meter
            label={STANDARD_SHORT_NAMES[standard]}
            value={reading.value}
            max={reading.scaleMax}
            hideLabel
            valueText={reading.category === null ? value : `${value} · ${reading.category}`}
          />
        </div>
      )}
      <div className="mt-4 flex flex-col gap-2 text-body text-text-muted">
        <p>
          <span className="text-text-secondary">{STANDARD_NAMES[standard]}.</span> {STANDARD_SCALES[standard]} Lower is
          better.
        </p>
        <p>Source: Open-Meteo Air Quality API, CAMS model data.</p>
      </div>
    </Card>
  );
}

export function UvCard({ current, todayMax }: { current: number | null; todayMax: number | null }) {
  const now = uvCategory(current);
  const max = uvCategory(todayMax);
  // Advice follows the day's peak: it is what protection has to cover.
  const advice = max ?? now;
  const show = (value: number | null, category: ReturnType<typeof uvCategory>) =>
    value === null || category === null ? NOT_AVAILABLE : `${formatNumber(value)} · ${category.label}`;
  return (
    <Card label="UV exposure">
      <div className="flex flex-col gap-3">
        <DataRow label="Now" value={show(current, now)} />
        <Meter label="UV index now" value={current} max={UV_METER_MAX} hideLabel valueText={show(current, now)} />
        <DataRow label="Today's maximum" value={show(todayMax, max)} />
      </div>
      <p className="mt-4 text-body text-text-secondary">
        {advice === null ? "UV data isn't available for this place at the moment." : advice.advice}
      </p>
      <p className="mt-2 text-caption text-text-muted">Categories and advice from the WHO Global Solar UV Index.</p>
    </Card>
  );
}

export const NO_POLLEN_COVERAGE =
  "Pollen data is not available for this location. Open-Meteo provides pollen forecasts for Europe only.";

export function PollenCard({ pollen }: { pollen: Record<PollenId, number | null> | null }) {
  return (
    <Card label="Pollen">
      {pollen === null ? (
        <p className="text-body text-text-muted">{NO_POLLEN_COVERAGE}</p>
      ) : (
        <>
          <div className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
            {POLLEN_TYPES.map((type) => {
              const value = pollen[type.id];
              const level = pollenLevel(type.group, value);
              return (
                <DataRow
                  key={type.id}
                  label={type.name}
                  value={value === null || level === null ? NOT_AVAILABLE : `${formatNumber(value)} grains/m³ · ${level}`}
                />
              );
            })}
          </div>
          <p className="mt-4 text-caption text-text-muted">
            Levels follow the pollen count scale of the AAAAI National Allergy Bureau, applied to the CAMS forecast for this
            hour. Open-Meteo covers Europe, in season.
          </p>
        </>
      )}
    </Card>
  );
}
