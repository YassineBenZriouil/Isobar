import { act, screen, waitFor } from "@testing-library/react";
import { onlineManager } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { WeatherServiceError } from "@/services/weather/models";
import { locationsStore } from "@/stores/locations";
import { LocationSearch, OFFLINE_SEARCH_MESSAGE } from "./LocationSearch";
import { place, renderWithProviders } from "./testUtils";

const searchPlaces = vi.fn();

vi.mock("@/services/geocoding/geocoding.service", () => ({
  MIN_SEARCH_LENGTH: 2,
  searchPlaces: (...args: unknown[]): unknown => searchPlaces(...args),
}));

const paris = place("geonames:1", "Paris", { admin1: "Île-de-France", country: "France" });
const parisTexas = place("geonames:2", "Paris", { admin1: "Texas", country: "United States" });

describe("LocationSearch", () => {
  beforeEach(() => {
    localStorage.clear();
    locationsStore.reload();
    searchPlaces.mockReset();
  });

  it("is a combobox that searches, moves with the arrow keys and chooses with Enter", async () => {
    searchPlaces.mockResolvedValue([paris, parisTexas]);
    const user = userEvent.setup();
    renderWithProviders(<LocationSearch />);

    const input = screen.getByRole("combobox", { name: "Search places" });
    expect(input).toHaveAttribute("aria-expanded", "false");
    expect(input).toHaveAttribute("aria-autocomplete", "list");

    await user.type(input, "par");
    const options = await screen.findAllByRole("option");
    expect(options).toHaveLength(2);
    expect(input).toHaveAttribute("aria-expanded", "true");
    expect(input).toHaveAttribute("aria-controls", screen.getByRole("listbox").id);
    expect(screen.getByText("Texas, United States")).toBeInTheDocument();

    // The first result is active, so Enter would take it.
    expect(input).toHaveAttribute("aria-activedescendant", options[0]?.id);
    expect(options[0]).toHaveAttribute("aria-selected", "true");

    await user.keyboard("{ArrowDown}");
    expect(input).toHaveAttribute("aria-activedescendant", options[1]?.id);
    await user.keyboard("{ArrowDown}");
    expect(input).toHaveAttribute("aria-activedescendant", options[0]?.id);
    await user.keyboard("{ArrowUp}");
    expect(input).toHaveAttribute("aria-activedescendant", options[1]?.id);

    await user.keyboard("{Enter}");
    expect(locationsStore.getSnapshot().active.id).toBe("geonames:2");
    expect(input).toHaveValue("");
    expect(input).toHaveAttribute("aria-expanded", "false");
    expect(searchPlaces).toHaveBeenCalledTimes(1);
  });

  it("debounces typing into one request", async () => {
    searchPlaces.mockResolvedValue([paris]);
    const user = userEvent.setup();
    renderWithProviders(<LocationSearch />);
    await user.type(screen.getByRole("combobox"), "paris");
    await screen.findByRole("option");
    expect(searchPlaces).toHaveBeenCalledTimes(1);
    expect(searchPlaces.mock.calls[0]?.[0]).toBe("paris");
  });

  it("closes on Escape, then clears on a second Escape", async () => {
    searchPlaces.mockResolvedValue([paris]);
    const user = userEvent.setup();
    renderWithProviders(<LocationSearch />);
    const input = screen.getByRole("combobox");
    await user.type(input, "par");
    await screen.findByRole("option");
    await user.keyboard("{Escape}");
    expect(input).toHaveAttribute("aria-expanded", "false");
    expect(input).toHaveValue("par");
    await user.keyboard("{Escape}");
    expect(input).toHaveValue("");
  });

  it("chooses a result with the mouse", async () => {
    searchPlaces.mockResolvedValue([paris]);
    const onSelect = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<LocationSearch onSelect={onSelect} />);
    await user.type(screen.getByRole("combobox"), "par");
    await user.click(await screen.findByRole("option", { name: "Paris, Île-de-France, France" }));
    expect(onSelect).toHaveBeenCalledWith(paris);
    expect(locationsStore.getSnapshot().active.id).toBe("geonames:1");
  });

  it("says when nothing matches", async () => {
    searchPlaces.mockResolvedValue([]);
    const user = userEvent.setup();
    renderWithProviders(<LocationSearch />);
    await user.type(screen.getByRole("combobox"), "zzqx");
    expect(
      await screen.findByText('No places match "zzqx". Check the spelling or try a nearby city.'),
    ).toBeInTheDocument();
  });

  it("shows an error when the search fails", async () => {
    searchPlaces.mockRejectedValue(new WeatherServiceError("invalid-response", "open-meteo", "bad"));
    const user = userEvent.setup();
    renderWithProviders(<LocationSearch />);
    await user.type(screen.getByRole("combobox"), "london");
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't search places.");
  });

  it("says it is offline instead of showing an empty popup", async () => {
    const onLine = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    onlineManager.setOnline(false);
    try {
      const user = userEvent.setup();
      renderWithProviders(<LocationSearch />);
      const input = screen.getByRole("combobox");
      await user.type(input, "london");
      // Shown in the popup and announced through the live region.
      expect(await screen.findAllByText(OFFLINE_SEARCH_MESSAGE)).toHaveLength(2);
      expect(input).toHaveAttribute("aria-expanded", "true");
      expect(screen.queryByRole("option")).not.toBeInTheDocument();
      expect(searchPlaces).not.toHaveBeenCalled();
    } finally {
      onlineManager.setOnline(true);
      onLine.mockRestore();
    }
  });

  it("lists recents, then favourites, when empty and focused", async () => {
    const rome = place("geonames:3", "Rome");
    const oslo = place("geonames:4", "Oslo");
    act(() => {
      locationsStore.update((state) => ({
        ...state,
        recents: [rome],
        saved: [{ ...oslo, favorite: true, savedAt: 1 }],
      }));
    });
    const user = userEvent.setup();
    renderWithProviders(<LocationSearch />);
    await user.click(screen.getByRole("combobox"));
    const groups = screen.getAllByRole("group");
    expect(groups.map((group) => group.getAttribute("aria-labelledby") !== null)).toEqual([true, true]);
    const options = screen.getAllByRole("option");
    expect(options.map((option) => option.getAttribute("aria-label"))).toEqual([
      "Rome, 48.85° N, 2.35° E",
      "Oslo, 48.85° N, 2.35° E",
    ]);
    // Nothing is active until the user moves.
    expect(screen.getByRole("combobox")).not.toHaveAttribute("aria-activedescendant");
    await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    expect(locationsStore.getSnapshot().active.id).toBe("geonames:4");
  });

  it("focuses the field with Ctrl+K and /", async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <>
        <button type="button">Elsewhere</button>
        <LocationSearch />
      </>,
    );
    const input = screen.getByRole("combobox");
    await user.click(screen.getByRole("button", { name: "Elsewhere" }));
    await user.keyboard("{Control>}k{/Control}");
    expect(input).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Elsewhere" }));
    await user.keyboard("/");
    await waitFor(() => {
      expect(input).toHaveFocus();
    });
    expect(input).toHaveValue("");
  });
});
