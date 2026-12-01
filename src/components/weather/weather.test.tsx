import { render, screen } from "@testing-library/react";
import type { ConditionFamily } from "@/services/weather/models";
import { ConditionIcon } from "./ConditionIcon";
import { CONDITION_ICONS } from "./conditionIcons";
import { WindDirection } from "./WindDirection";

const FAMILIES: ConditionFamily[] = [
  "clear", "partly-cloudy", "cloudy", "fog", "drizzle", "rain", "freezing-rain",
  "snow", "showers", "snow-showers", "thunderstorm", "unknown",
];

describe("ConditionIcon", () => {
  it("maps every family by day and night", () => {
    for (const family of FAMILIES) {
      expect(CONDITION_ICONS[family].day).toBeDefined();
      expect(CONDITION_ICONS[family].night).toBeDefined();
    }
    expect(CONDITION_ICONS.clear.day).not.toBe(CONDITION_ICONS.clear.night);
  });

  it("is decorative by default and named when given a title", () => {
    const { container } = render(<ConditionIcon family="rain" size="lg" />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("width", "18");
    expect(svg).toHaveAttribute("stroke", "currentColor");

    render(<ConditionIcon family="clear" isDay={false} title="Clear night" />);
    expect(screen.getByRole("img", { name: "Clear night" })).toBeInTheDocument();
  });
});

describe("WindDirection", () => {
  it("points where the wind blows to and announces where it comes from", () => {
    render(<WindDirection degrees={315} showLabel />);
    expect(screen.getByTestId("wind-arrow")).toHaveStyle({ transform: "rotate(135deg)" });
    expect(screen.getByText("from northwest")).toHaveClass("sr-only");
    expect(screen.getByText("NW")).toBeInTheDocument();
  });

  it("handles missing direction", () => {
    render(<WindDirection degrees={null} />);
    expect(screen.getByText("Wind direction not available")).toBeInTheDocument();
  });
});
