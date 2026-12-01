import { render, screen } from "@testing-library/react";
import { IsobarLogo, IsobarMark } from "./Logo";

describe("IsobarMark", () => {
  it("is decorative and hidden from assistive tech without a title", () => {
    const { container } = render(<IsobarMark />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).not.toHaveAttribute("role");
    expect(container.querySelector("title")).toBeNull();
  });

  it("is a named image when given a title", () => {
    render(<IsobarMark title="Isobar" />);
    expect(screen.getByRole("img", { name: "Isobar" })).toBeInTheDocument();
  });

  it("draws in currentColor with no fill, at the requested size", () => {
    const { container } = render(<IsobarMark size={40} />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("viewBox", "0 0 24 24");
    expect(svg).toHaveAttribute("width", "40");
    expect(svg).toHaveAttribute("stroke", "currentColor");
    expect(svg).toHaveAttribute("fill", "none");
  });

  it("uses three loops from 24px and the compact two loops plus a dot below", () => {
    const full = render(<IsobarMark size={24} />);
    expect(full.container.querySelectorAll("path")).toHaveLength(3);
    expect(full.container.querySelector("circle")).toBeNull();
    full.unmount();

    const compact = render(<IsobarMark size={16} />);
    expect(compact.container.querySelectorAll("path")).toHaveLength(2);
    expect(compact.container.querySelector("circle")).toHaveAttribute("fill", "currentColor");
    compact.unmount();

    const forced = render(<IsobarMark size={16} variant="full" />);
    expect(forced.container.querySelectorAll("path")).toHaveLength(3);
  });
});

describe("IsobarLogo", () => {
  it("pairs the hidden mark with the lowercase wordmark as text", () => {
    const { container } = render(<IsobarLogo />);
    expect(screen.getByText("isobar")).toBeInTheDocument();
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });
});
