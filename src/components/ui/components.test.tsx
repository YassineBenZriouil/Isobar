import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Provenance } from "@/services/weather/models";
import { Card } from "./Card";
import { DataRow } from "./DataRow";
import { ErrorState } from "./ErrorState";
import { GhostButton, IconButton } from "./Button";
import { Meter } from "./Meter";
import { SourceNote } from "./SourceNote";
import { TextField } from "./TextField";

describe("ui components", () => {
  it("Card names its region with the label", () => {
    render(<Card label="Wind">content</Card>);
    expect(screen.getByRole("region", { name: "Wind" })).toBeInTheDocument();
  });

  it("IconButton requires and uses an accessible name", () => {
    render(<IconButton label="Settings" icon={<svg aria-hidden="true" />} />);
    expect(screen.getByRole("button", { name: "Settings" })).toHaveAttribute("title", "Settings");
  });

  it("GhostButton exposes its pressed state", () => {
    render(<GhostButton active>Celsius</GhostButton>);
    expect(screen.getByRole("button", { name: "Celsius" })).toHaveAttribute("aria-pressed", "true");
  });

  it("DataRow reads a missing value as 'not available'", () => {
    render(<DataRow label="Visibility" value="—" />);
    expect(screen.getByText("not available")).toHaveClass("sr-only");
  });

  it("TextField links its error and sets aria-invalid", () => {
    render(<TextField label="City" error="Enter a city name." />);
    const input = screen.getByLabelText("City");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Enter a city name.");
    expect(input).toHaveClass("ybz-shake");
  });

  it("ErrorState says what happened and offers a retry", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(<ErrorState title="Couldn't load the forecast." body="Check your connection and try again." onRetry={onRetry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load the forecast.");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("Meter exposes value and text", () => {
    render(<Meter label="UV index" value={6} max={11} valueText="6 · High" />);
    const meter = screen.getByRole("meter", { name: "UV index" });
    expect(meter).toHaveAttribute("aria-valuenow", "6");
    expect(meter).toHaveAttribute("aria-valuetext", "6 · High");
  });

  it("SourceNote links the attribution", () => {
    const provenance: Provenance = {
      provider: "open-meteo",
      product: "Open-Meteo Forecast API",
      fetchedAt: 0,
      attribution: "Weather data by Open-Meteo.com",
      attributionUrl: "https://open-meteo.com/",
    };
    render(<SourceNote provenance={provenance} />);
    expect(screen.getByRole("link", { name: "Weather data by Open-Meteo.com" })).toHaveAttribute(
      "href",
      "https://open-meteo.com/",
    );
  });
});
