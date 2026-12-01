import { render, screen } from "@testing-library/react";
import { LineChart } from "recharts";
import { ChartFrame } from "./ChartFrame";
import { ChartTooltipContent } from "./ChartTooltipContent";
import { seriesLineProps, SERIES_STYLES } from "./index";

describe("charts", () => {
  it("ChartFrame gives the chart a text summary", () => {
    render(
      <ChartFrame summary="Temperature rises from 4° to 11° by 15:00.">
        <LineChart data={[]} />
      </ChartFrame>,
    );
    expect(screen.getByText("Temperature rises from 4° to 11° by 15:00.")).toHaveClass("sr-only");
  });

  it("encodes four series by grey and stroke style", () => {
    expect(new Set(SERIES_STYLES.map((s) => s.colorClass)).size).toBe(4);
    expect(new Set(SERIES_STYLES.map((s) => s.strokeDasharray)).size).toBe(4);
    expect(seriesLineProps(0, { highlight: true })).toMatchObject({ stroke: "currentColor", strokeWidth: 2 });
    expect(seriesLineProps(2).strokeDasharray).toBe("1 3");
  });

  it("tooltip content formats label and values", () => {
    render(
      <ChartTooltipContent
        active
        label={1}
        formatLabel={(l) => `Hour ${String(l)}`}
        formatValue={(v) => `${String(v)}°`}
        payload={[{ name: "Temperature", value: 12, graphicalItemId: "a" }]}
      />,
    );
    expect(screen.getByText("Hour 1")).toBeInTheDocument();
    expect(screen.getByText("12°")).toBeInTheDocument();
  });
});
