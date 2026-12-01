import { ChevronRight } from "lucide-react";
import { Link } from "react-router";
import { IsobarLogo } from "@/components/brand";
import { APP_VERSION, Page } from "@/components/layout";
import { Card, DataRow } from "@/components/ui";
import { cn } from "@/lib/cn";
import { openWeatherMapKey } from "@/services/weather/providerRegistry";

const TAGLINE = "The weather, read plainly.";

const PAGES = [
  {
    path: "/",
    name: "Today",
    shows: "Current conditions, the next 48 hours and the 7- or 14-day forecast, with short notes drawn from the numbers.",
  },
  { path: "/air", name: "Air", shows: "Air quality index, pollutants, a 48-hour trend, UV index and pollen." },
  {
    path: "/map",
    name: "Map",
    shows: "Precipitation radar for the past 2 hours, and grid layers for temperature, wind, cloud and precipitation.",
  },
  {
    path: "/history",
    name: "History",
    shows: "Observed daily weather back to 1940, and the coming week next to the same dates last year.",
  },
  {
    path: "/places",
    name: "Places",
    shows: "Saved, favourite and recent places, and a side-by-side comparison of up to 4.",
  },
  { path: "/settings", name: "Settings", shows: "Units, time format, forecast length and theme." },
] as const;

const DATA_SOURCES = [
  {
    name: "Open-Meteo",
    url: "https://open-meteo.com/",
    use: "Forecasts, air quality, history and place search. Weather data by Open-Meteo.com, CC BY 4.0.",
  },
  { name: "RainViewer", url: "https://www.rainviewer.com/", use: "Radar. Weather data by RainViewer." },
  { name: "OpenFreeMap", url: "https://openfreemap.org/", use: "Map tiles." },
  {
    name: "OpenStreetMap contributors",
    url: "https://www.openstreetmap.org/copyright",
    use: "Map data, ODbL.",
  },
] as const;

const OPENWEATHERMAP_URL = "https://openweathermap.org/";

const LIMITS = [
  "Pollen covers Europe only. Elsewhere it shows as not available.",
  "Observed history ends about 7 days ago, when the reanalysis data is complete.",
  "Radar covers the past 2 hours and stops adding detail beyond zoom level 7.",
  "There are no weather alerts. None of these providers supplies official warnings.",
] as const;

const PRIVACY = [
  "No account, no analytics and no tracking.",
  "Saved places, recent places and settings stay in this browser's local storage. Clear them in Settings.",
  "Your location is read only when you press Use my location, and is rounded to 2 decimal places (about 1 km).",
  "Requests go directly from this browser to the providers above. Like any website, they see your IP address and the places you look up.",
] as const;

const linkClass = cn(
  "self-start text-body text-text-secondary underline underline-offset-2 decoration-border-input rounded-chip",
  "hover:text-text-primary hover:decoration-text-primary",
  "transition-colors duration-(--ybz-motion-duration-hover) ease-standard",
);

const rowsClass = "flex flex-col divide-y divide-border-subtle";
const subLabelClass = "text-label uppercase text-text-muted";

function ExternalLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={linkClass}>
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function DataSourcesCard() {
  const fallbackConfigured = openWeatherMapKey() !== null;
  return (
    <Card label="Data sources">
      <div className={rowsClass}>
        <ul className="flex flex-col gap-3 pb-3">
          {DATA_SOURCES.map((source) => (
            <li key={source.name} className="flex flex-col gap-0.5">
              <ExternalLink href={source.url}>{source.name}</ExternalLink>
              <span className="text-caption text-text-muted">{source.use}</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-col items-start gap-2 py-3 md:flex-row md:items-center md:justify-between md:gap-4">
          <div className="flex min-w-0 flex-col gap-0.5">
            <ExternalLink href={OPENWEATHERMAP_URL}>OpenWeatherMap</ExternalLink>
            <span className="text-caption text-text-muted">
              Optional backup for current conditions when Open-Meteo is unavailable. Weather data provided by
              OpenWeather.
            </span>
          </div>
          <span className="shrink-0 whitespace-nowrap text-value text-text-secondary">
            {fallbackConfigured ? "Configured" : "Not configured"}
          </span>
        </div>
        <div className="flex flex-col gap-2 pt-3">
          <h3 className={subLabelClass}>Known limits</h3>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-body text-text-secondary marker:text-text-ghost">
            {LIMITS.map((limit) => (
              <li key={limit}>{limit}</li>
            ))}
          </ul>
        </div>
      </div>
    </Card>
  );
}

/**
 * About Isobar: what it is, what each page shows, where the data comes from, what stays
 * in the browser, and the version. Reached from the sidebar and, on phones, from Settings.
 */
export function AboutPage() {
  return (
    <Page title="About" width="wide">
      <div className="flex flex-col gap-stack-lg">
        <Card>
          <div className="flex flex-col gap-stack-md">
            <IsobarLogo />
            <p className="text-title text-text-primary">{TAGLINE}</p>
            <p className="text-body text-text-secondary">
              Isobar shows the weather for any place: current conditions, forecasts, air quality, radar and observed
              history. Numbers come first, in your units and in the place&apos;s local time. Forecasts say what is
              likely, not what is certain. It runs in this browser and reads public weather data directly from the
              providers below. The name comes from the lines of equal pressure on a weather chart.
            </p>
          </div>
        </Card>

        <Card label="What it shows">
          <ul className={rowsClass}>
            {PAGES.map((page) => (
              <li key={page.path}>
                <Link
                  to={page.path}
                  className={cn(
                    "group flex items-center justify-between gap-3 py-3 rounded-chip",
                    "transition-colors duration-(--ybz-motion-duration-hover) ease-standard",
                  )}
                >
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-body font-medium text-text-primary">{page.name}</span>
                    <span className="text-caption text-text-muted">{page.shows}</span>
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    size={16}
                    strokeWidth={1.75}
                    className="shrink-0 text-icon-inactive group-hover:text-text-primary"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <DataSourcesCard />

        <Card label="Privacy">
          <ul className="flex list-disc flex-col gap-1 pl-5 text-body text-text-secondary marker:text-text-ghost">
            {PRIVACY.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Card>

        <Card label="Build">
          <div className="flex flex-col gap-2">
            <DataRow label="Version" value={APP_VERSION} />
            <DataRow label="Design system" value="YBZ Design System" />
          </div>
        </Card>
      </div>
    </Page>
  );
}
