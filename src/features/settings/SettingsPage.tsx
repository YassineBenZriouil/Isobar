import { useEffect, useState, type ReactNode } from "react";
import { APP_VERSION, Page } from "@/components/layout";
import { Card, Dialog, GhostButton, SegmentedControl, type SegmentedOption } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  UNIT_NAMES,
  UNIT_SYMBOLS,
  type DistanceUnit,
  type PrecipitationUnit,
  type PressureUnit,
  type TemperatureUnit,
  type WindUnit,
} from "@/lib/units";
import {
  defaultPreferences,
  useLocations,
  usePreferences,
  useTheme,
  type ForecastDays,
  type Theme,
  type TimeFormat,
} from "@/stores";
import { preferencesStore } from "@/stores/preferences";
import { openWeatherMapKey } from "@/services/weather/providerRegistry";

const THEME_OPTIONS: readonly SegmentedOption<Theme>[] = [
  { value: "dark", label: "Dark" },
  { value: "light", label: "Light" },
  { value: "auto", label: "Auto" },
];

const TEMPERATURE_OPTIONS: readonly SegmentedOption<TemperatureUnit>[] = [
  { value: "celsius", label: UNIT_SYMBOLS.celsius },
  { value: "fahrenheit", label: UNIT_SYMBOLS.fahrenheit },
];

const WIND_OPTIONS: readonly SegmentedOption<WindUnit>[] = [
  { value: "kmh", label: UNIT_SYMBOLS.kmh },
  { value: "mph", label: UNIT_SYMBOLS.mph },
  { value: "ms", label: UNIT_SYMBOLS.ms },
  { value: "kn", label: UNIT_SYMBOLS.kn },
];

const PRECIPITATION_OPTIONS: readonly SegmentedOption<PrecipitationUnit>[] = [
  { value: "mm", label: UNIT_SYMBOLS.mm },
  { value: "inch", label: UNIT_SYMBOLS.inch },
];

const PRESSURE_OPTIONS: readonly SegmentedOption<PressureUnit>[] = [
  { value: "hpa", label: UNIT_NAMES.hpa },
  { value: "inhg", label: UNIT_NAMES.inhg },
];

const DISTANCE_OPTIONS: readonly SegmentedOption<DistanceUnit>[] = [
  { value: "km", label: UNIT_SYMBOLS.km },
  { value: "mi", label: UNIT_SYMBOLS.mi },
];

const TIME_FORMAT_OPTIONS: readonly SegmentedOption<TimeFormat>[] = [
  { value: "auto", label: "Auto" },
  { value: "12h", label: "12-hour" },
  { value: "24h", label: "24-hour" },
];

const FORECAST_OPTIONS: readonly SegmentedOption<ForecastDays>[] = [
  { value: 7, label: "7 days" },
  { value: 14, label: "14 days" },
];

const DATA_SOURCES = [
  { name: "Open-Meteo", url: "https://open-meteo.com/", use: "Forecasts, air quality, history and place search" },
  { name: "RainViewer", url: "https://www.rainviewer.com/", use: "Radar" },
  { name: "OpenFreeMap", url: "https://openfreemap.org/", use: "Map tiles" },
  { name: "OpenStreetMap contributors", url: "https://www.openstreetmap.org/copyright", use: "Map data" },
] as const;

const rowClass = "flex flex-col items-start gap-2 py-3 md:flex-row md:items-center md:justify-between md:gap-4";
/** Rows sit in this list so the hairline falls between rows, never after the last. */
const rowsClass = "flex flex-col divide-y divide-border-subtle";
const rowLabelClass = "text-label uppercase text-text-muted md:whitespace-nowrap";

/** Label left, control right; stacks on phones. The control carries the accessible name. */
function SettingRow({ label, children, help }: { label: string; children: ReactNode; help?: string }) {
  return (
    <div className={rowClass}>
      <div className="min-w-0">
        <span aria-hidden="true" className={rowLabelClass}>
          {label}
        </span>
        {help !== undefined && <p className="mt-1 text-caption text-text-muted">{help}</p>}
      </div>
      <div className="max-w-full shrink-0">{children}</div>
    </div>
  );
}

function SegmentedRow<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <SettingRow label={label}>
      <SegmentedControl label={label} options={options} value={value} onChange={onChange} />
    </SettingRow>
  );
}

/** Outlined danger button: never a filled red (YBZ destructive-actions pattern). */
function DangerButton({
  children,
  onClick,
  disabled,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex items-center justify-center whitespace-nowrap rounded-tab border border-error-border",
        "text-button-ghost text-text-primary px-3 py-[0.55rem] min-h-touch-target md:min-h-0",
        "transition-colors duration-(--ybz-motion-duration-hover) ease-standard",
        "enabled:hover:bg-state-hover enabled:active:bg-state-active",
        "disabled:opacity-40 disabled:cursor-default",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring",
      )}
    >
      {children}
    </button>
  );
}

type PendingConfirm = "saved" | "reset" | null;

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

function DataSection() {
  const locations = useLocations();
  const { saved, recents } = locations;
  const { setTheme } = useTheme();
  const [pending, setPending] = useState<PendingConfirm>(null);
  const close = () => {
    setPending(null);
  };

  // Destructive confirms open with focus on Cancel, so Enter cannot destroy data. Runs
  // after the Dialog's own effect has called showModal(), which focuses its first button.
  useEffect(() => {
    if (pending === null) return;
    document.querySelector<HTMLButtonElement>(`[data-confirm-cancel="${pending}"]`)?.focus();
  }, [pending]);

  const clearSaved = () => {
    for (const place of saved) locations.remove(place.id);
    close();
  };

  const resetSettings = () => {
    preferencesStore.set(defaultPreferences());
    setTheme("dark");
    close();
  };

  return (
    <Card label="Data">
      <div className={rowsClass}>
        <SettingRow
          label="Recent places"
          help={recents.length === 0 ? "None yet." : plural(recents.length, "recent place", "recent places") + "."}
        >
          <GhostButton
            onClick={() => {
              locations.clearRecents();
            }}
            disabled={recents.length === 0}
          >
            Clear recent places
          </GhostButton>
        </SettingRow>
        <SettingRow
          label="Saved places"
          help={saved.length === 0 ? "None yet." : plural(saved.length, "saved place", "saved places") + "."}
        >
          <DangerButton
            onClick={() => {
              setPending("saved");
            }}
            disabled={saved.length === 0}
          >
            Clear saved places
          </DangerButton>
        </SettingRow>
        <SettingRow label="Settings" help="Units, time format, forecast length and theme.">
          <DangerButton
            onClick={() => {
              setPending("reset");
            }}
          >
            Reset settings
          </DangerButton>
        </SettingRow>
      </div>

      <Dialog
        open={pending === "saved"}
        onClose={close}
        role="alertdialog"
        title="Clear saved places"
        footer={
          <>
            <GhostButton data-confirm-cancel="saved" onClick={close}>
              Cancel
            </GhostButton>
            <DangerButton onClick={clearSaved}>Clear saved places</DangerButton>
          </>
        }
      >
        <p className="text-body text-text-secondary">
          Remove {plural(saved.length, "saved place", "saved places")}, favourites included?
        </p>
        <p className="mt-2 text-body text-text-muted">This can't be undone. Recent places are kept.</p>
      </Dialog>

      <Dialog
        open={pending === "reset"}
        onClose={close}
        role="alertdialog"
        title="Reset settings"
        footer={
          <>
            <GhostButton data-confirm-cancel="reset" onClick={close}>
              Cancel
            </GhostButton>
            <DangerButton onClick={resetSettings}>Reset settings</DangerButton>
          </>
        }
      >
        <p className="text-body text-text-secondary">
          Return units, time format, forecast length and theme to their defaults?
        </p>
        <p className="mt-2 text-body text-text-muted">Saved and recent places are kept.</p>
      </Dialog>
    </Card>
  );
}

function AboutSection() {
  const fallbackConfigured = openWeatherMapKey() !== null;
  return (
    <Card label="About">
      <div className={rowsClass}>
        <div className="flex flex-col gap-2 py-3">
          <span className={rowLabelClass}>Data sources</span>
          <ul className="flex flex-col gap-2">
            {DATA_SOURCES.map((source) => (
              <li key={source.name} className="flex flex-col gap-0.5">
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                  className={cn(
                    "self-start text-body text-text-secondary underline underline-offset-2 decoration-border-input rounded-chip",
                    "hover:text-text-primary hover:decoration-text-primary",
                    "transition-colors duration-(--ybz-motion-duration-hover) ease-standard",
                  )}
                >
                  {source.name}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
                <span className="text-caption text-text-muted">{source.use}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className={rowClass}>
          <div className="min-w-0">
            <span className={rowLabelClass}>OpenWeatherMap fallback</span>
            <p className="mt-1 text-caption text-text-muted">
              Used for current conditions when Open-Meteo is unavailable.
            </p>
          </div>
          <span className="shrink-0 whitespace-nowrap text-value text-text-secondary">
            {fallbackConfigured ? "Configured" : "Not configured"}
          </span>
        </div>
        <div className={rowClass}>
          <span className={rowLabelClass}>Version</span>
          <span className="text-value text-text-secondary tabular-nums">{APP_VERSION}</span>
        </div>
      </div>
    </Card>
  );
}

/**
 * Settings page: every change applies and persists immediately. Uses the 560px column:
 * label-left rows with a four-option wind control do not fit 400px.
 */
export function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { preferences, setPreference } = usePreferences();

  return (
    <Page title="Settings" meta="Saved automatically" width="wide">
      <div className="flex flex-col gap-stack-lg">
        <Card label="Appearance">
          <div className={rowsClass}>
            <SegmentedRow label="Theme" options={THEME_OPTIONS} value={theme} onChange={setTheme} />
          </div>
        </Card>

        <Card label="Units">
          <div className={rowsClass}>
            <SegmentedRow
              label="Temperature"
              options={TEMPERATURE_OPTIONS}
              value={preferences.temperatureUnit}
              onChange={(value) => {
                setPreference("temperatureUnit", value);
              }}
            />
            <SegmentedRow
              label="Wind"
              options={WIND_OPTIONS}
              value={preferences.windUnit}
              onChange={(value) => {
                setPreference("windUnit", value);
              }}
            />
            <SegmentedRow
              label="Precipitation"
              options={PRECIPITATION_OPTIONS}
              value={preferences.precipitationUnit}
              onChange={(value) => {
                setPreference("precipitationUnit", value);
              }}
            />
            <SegmentedRow
              label="Pressure"
              options={PRESSURE_OPTIONS}
              value={preferences.pressureUnit}
              onChange={(value) => {
                setPreference("pressureUnit", value);
              }}
            />
            <SegmentedRow
              label="Distance"
              options={DISTANCE_OPTIONS}
              value={preferences.distanceUnit}
              onChange={(value) => {
                setPreference("distanceUnit", value);
              }}
            />
            <SegmentedRow
              label="Time format"
              options={TIME_FORMAT_OPTIONS}
              value={preferences.timeFormat}
              onChange={(value) => {
                setPreference("timeFormat", value);
              }}
            />
            <SegmentedRow
              label="Forecast length"
              options={FORECAST_OPTIONS}
              value={preferences.forecastDays}
              onChange={(value) => {
                setPreference("forecastDays", value);
              }}
            />
          </div>
        </Card>

        <DataSection />
        <AboutSection />
      </div>
    </Page>
  );
}
