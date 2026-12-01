import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Preferences } from "@/stores/preferences";
import { DailyForecast } from "./DailyForecast";
import { localDateKey, periodExtent, rangeBar, sunEventsBetween, uvCategory } from "./forecastMath";
import { HourlyForecast } from "./HourlyForecast";
import { hourlySummary } from "./summary";
import { BASE_TIME, day, emptyHour, HOUR, hours, TIMEZONE } from "./testing/makeForecast";

const preferences: Preferences = {
  temperatureUnit: "celsius",
  windUnit: "kmh",
  precipitationUnit: "mm",
  pressureUnit: "hpa",
  distanceUnit: "km",
  timeFormat: "24h",
  forecastDays: 7,
};

describe("forecastMath", () => {
  it("maps UV to the WHO categories", () => {
    expect([0, 2.4, 3, 5.4, 5.6, 7, 8, 10, 11].map(uvCategory)).toEqual([
      "Low",
      "Low",
      "Moderate",
      "Moderate",
      "High",
      "High",
      "Very high",
      "Very high",
      "Extreme",
    ]);
    expect(uvCategory(null)).toBeNull();
    expect(uvCategory(-1)).toBeNull();
  });

  it("reads calendar dates in the location's zone", () => {
    const lateUtc = Date.UTC(2026, 11, 1, 23, 30);
    expect(localDateKey(lateUtc, "Europe/London")).toBe("2026-12-01");
    expect(localDateKey(lateUtc, "Asia/Tokyo")).toBe("2026-12-02");
    expect(localDateKey(lateUtc, "+02:00")).toBe("2026-12-02");
  });

  it("positions a day's range on the period scale", () => {
    expect(rangeBar(5, 10, 0, 20)).toEqual({ start: 25, width: 25 });
    expect(rangeBar(10, 10, 0, 20)).toEqual({ start: 50, width: 2 });
    expect(rangeBar(null, 10, 0, 20)).toBeNull();
    expect(rangeBar(5, 5, 5, 5)).toEqual({ start: 0, width: 100 });
    expect(periodExtent([day(0), day(1), day(2, { temperatureMax: null })])).toEqual({ min: 4, max: 12 });
    expect(periodExtent([])).toEqual({ min: null, max: null });
  });

  it("finds sunrises and sunsets inside a range", () => {
    const events = sunEventsBetween([day(0), day(1)], BASE_TIME, BASE_TIME + 24 * HOUR);
    expect(events.map((event) => event.kind)).toEqual(["sunset", "sunrise"]);
  });
});

describe("hourlySummary", () => {
  it("states the range with times and the wettest hour", () => {
    const points = hours(12, (i) => ({ temperature: 5 + i, precipitationProbability: i === 3 ? 60 : 5 }));
    expect(hourlySummary(points, TIMEZONE, preferences)).toBe(
      "Over the next 12 hours the temperature ranges from 5°C at 10:00 to 16°C at 21:00. Highest chance of precipitation 60% at 13:00.",
    );
  });

  it("copes with all-null data", () => {
    const points = Array.from({ length: 12 }, (_, i) => emptyHour(BASE_TIME + i * HOUR));
    expect(hourlySummary(points, TIMEZONE, preferences)).toBe("No temperature data for the next 12 hours.");
  });
});

describe("HourlyForecast", () => {
  it("switches range and lists hours with sunrise and sunset", async () => {
    render(
      <HourlyForecast hourly={hours(48)} daily={[day(0), day(1), day(2)]} timezone={TIMEZONE} preferences={preferences} />,
    );
    const list = screen.getByRole("region", { name: "Hour by hour, next 24 hours" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(24 + 2);
    expect(within(list).getByText("Sunset")).toBeInTheDocument();
    expect(within(list).getByText("Now")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("radio", { name: "12 h" }));
    expect(screen.getByRole("region", { name: "Hour by hour, next 12 hours" })).toBeInTheDocument();
  });

  it("reads missing values as not available", () => {
    const points = Array.from({ length: 12 }, (_, i) => emptyHour(BASE_TIME + i * HOUR));
    render(<HourlyForecast hourly={points} daily={[]} timezone={TIMEZONE} preferences={preferences} />);
    const list = screen.getByRole("region", { name: /Hour by hour/ });
    expect(within(list).getAllByText("not available").length).toBeGreaterThan(0);
    expect(within(list).queryByText("0°")).not.toBeInTheDocument();
  });
});

describe("DailyForecast", () => {
  it("expands one day at a time and changes the period", async () => {
    const onDaysChange = vi.fn();
    render(
      <DailyForecast
        daily={Array.from({ length: 7 }, (_, i) => day(i))}
        timezone={TIMEZONE}
        preferences={preferences}
        onDaysChange={onDaysChange}
      />,
    );
    const rows = screen.getAllByRole("button", { expanded: false });
    expect(rows).toHaveLength(7);
    expect(rows[0]).toHaveAccessibleName(/^Today/);

    const [first, second] = rows;
    if (!first || !second) throw new Error("expected rows");
    await userEvent.click(first);
    expect(first).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(second);
    expect(first).toHaveAttribute("aria-expanded", "false");
    expect(second).toHaveAttribute("aria-expanded", "true");

    await userEvent.click(screen.getByRole("radio", { name: "14 days" }));
    expect(onDaysChange).toHaveBeenCalledWith(14);
  });
});
