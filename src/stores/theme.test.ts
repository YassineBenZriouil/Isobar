import { act, renderHook } from "@testing-library/react";
import { parseTheme, startThemeSync, themeStore, THEME_STORAGE_KEY, useTheme } from "./theme";

type Listener = (event: { matches: boolean }) => void;

function mockSystemTheme(light: boolean) {
  const listeners = new Set<Listener>();
  const query = {
    matches: light,
    media: "(prefers-color-scheme: light)",
    addEventListener: (_: string, listener: Listener) => listeners.add(listener),
    removeEventListener: (_: string, listener: Listener) => listeners.delete(listener),
  };
  vi.stubGlobal("matchMedia", () => query);
  return {
    set(next: boolean) {
      query.matches = next;
      for (const listener of listeners) listener({ matches: next });
    },
  };
}

function metaContent() {
  return document.querySelector('meta[name="theme-color"]')?.getAttribute("content");
}

describe("theme", () => {
  let stop: () => void = () => undefined;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = "";
    document.head.innerHTML = '<meta name="theme-color" content="#000000">';
    themeStore.reload();
  });

  afterEach(() => {
    stop();
    vi.unstubAllGlobals();
  });

  it("parses stored values and defaults to dark", () => {
    expect(parseTheme(null)).toBe("dark");
    expect(parseTheme("LIGHT")).toBe("light");
    expect(parseTheme("auto")).toBe("auto");
    expect(parseTheme("purple")).toBe("dark");
  });

  it("applies the light class and theme-color, and persists the raw value", () => {
    mockSystemTheme(false);
    stop = startThemeSync();
    const { result } = renderHook(() => useTheme());
    expect(document.documentElement.classList.contains("light")).toBe(false);

    act(() => {
      result.current.setTheme("light");
    });
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(document.documentElement.classList.contains("light")).toBe(true);
    expect(metaContent()).toBe("#f5f5f7");
    expect(result.current.effectiveTheme).toBe("light");

    act(() => {
      result.current.setTheme("dark");
    });
    expect(document.documentElement.classList.contains("light")).toBe(false);
    expect(metaContent()).toBe("#000000");
  });

  it("follows the OS live while auto", () => {
    const system = mockSystemTheme(false);
    stop = startThemeSync();
    const { result } = renderHook(() => useTheme());
    act(() => {
      result.current.setTheme("auto");
    });
    expect(result.current.effectiveTheme).toBe("dark");

    act(() => {
      system.set(true);
    });
    expect(document.documentElement.classList.contains("light")).toBe(true);
    expect(result.current.effectiveTheme).toBe("light");
    expect(result.current.theme).toBe("auto");
  });

  it("toggle cycles dark and light only; from auto it picks the opposite of what shows", () => {
    mockSystemTheme(true);
    stop = startThemeSync();
    const { result } = renderHook(() => useTheme());
    act(() => {
      result.current.setTheme("auto");
    });
    act(() => {
      result.current.toggleTheme();
    });
    expect(result.current.theme).toBe("dark");
    act(() => {
      result.current.toggleTheme();
    });
    expect(result.current.theme).toBe("light");
    act(() => {
      result.current.toggleTheme();
    });
    expect(result.current.theme).toBe("dark");
  });
});
