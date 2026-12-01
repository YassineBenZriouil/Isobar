import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { SegmentedControl, Toggle } from "./SegmentedControl";

const OPTIONS = [
  { value: "dark", label: "Dark" },
  { value: "light", label: "Light" },
  { value: "auto", label: "Auto" },
] as const;

type ThemeValue = (typeof OPTIONS)[number]["value"];

function Harness({ onChange }: { onChange?: (value: ThemeValue) => void }) {
  const [value, setValue] = useState<ThemeValue>("dark");
  return (
    <SegmentedControl
      label="Theme"
      options={OPTIONS}
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    />
  );
}

describe("SegmentedControl", () => {
  it("exposes radio-group semantics with one tab stop", () => {
    render(<Harness />);
    expect(screen.getByRole("radiogroup", { name: "Theme" })).toBeInTheDocument();
    const radios = screen.getAllByRole("radio");
    expect(radios).toHaveLength(3);
    expect(screen.getByRole("radio", { name: "Dark" })).toHaveAttribute("aria-checked", "true");
    expect(radios.map((r) => r.tabIndex)).toEqual([0, -1, -1]);
  });

  it("moves the selection with arrow keys, wrapping, and with Home / End", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);

    await user.tab();
    expect(screen.getByRole("radio", { name: "Dark" })).toHaveFocus();

    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Light" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Light" })).toHaveFocus();

    await user.keyboard("{ArrowDown}{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Dark" })).toHaveAttribute("aria-checked", "true");

    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("radio", { name: "Auto" })).toHaveAttribute("aria-checked", "true");

    await user.keyboard("{Home}");
    expect(screen.getByRole("radio", { name: "Dark" })).toHaveFocus();
    await user.keyboard("{End}");
    expect(screen.getByRole("radio", { name: "Auto" })).toHaveFocus();

    expect(onChange.mock.calls.map(([v]: unknown[]) => v)).toEqual(["light", "auto", "dark", "auto", "dark", "auto"]);
    expect(screen.getByRole("radio", { name: "Auto" }).tabIndex).toBe(0);
  });

  it("selects on click", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("radio", { name: "Auto" }));
    expect(screen.getByRole("radio", { name: "Auto" })).toHaveAttribute("aria-checked", "true");
  });
});

describe("Toggle", () => {
  it("is an On / Off pair with both states visible", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Toggle label="Keep awake" checked={false} onChange={onChange} />);
    expect(screen.getByRole("radiogroup", { name: "Keep awake" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Off" })).toHaveAttribute("aria-checked", "true");
    await user.click(screen.getByRole("radio", { name: "On" }));
    expect(onChange).toHaveBeenCalledWith(true);
  });
});
