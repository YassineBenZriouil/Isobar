import { TAB_BAR_SLOTS } from "@/components/layout";
import { APP_NAME, APP_ROUTES, documentTitleFor, findRoute } from "./routes";

describe("route registry", () => {
  it("lists the seven pages in navigation order, About after Settings", () => {
    expect(APP_ROUTES).toHaveLength(7);
    expect(APP_ROUTES.map((route) => route.path)).toEqual([
      "/",
      "/air",
      "/map",
      "/history",
      "/places",
      "/settings",
      "/about",
    ]);
    expect(APP_ROUTES.map((route) => route.label)).toEqual([
      "Today",
      "Air",
      "Map",
      "History",
      "Places",
      "Settings",
      "About",
    ]);
  });

  it("keeps the phone tab bar to the same five pages", () => {
    expect(APP_ROUTES.slice(0, TAB_BAR_SLOTS).map((route) => route.path)).toEqual([
      "/",
      "/air",
      "/map",
      "/history",
      "/places",
    ]);
  });

  it("keeps every label short enough for the tab bar", () => {
    for (const route of APP_ROUTES) expect(route.label.length).toBeLessThanOrEqual(12);
  });

  it("builds document titles, ignoring a trailing slash", () => {
    expect(APP_NAME).toBe("Isobar");
    expect(documentTitleFor("/")).toBe("Today · Isobar");
    expect(documentTitleFor("/air")).toBe("Air quality · Isobar");
    expect(documentTitleFor("/history/")).toBe("History · Isobar");
    expect(documentTitleFor("/about")).toBe("About · Isobar");
    expect(documentTitleFor("/nowhere")).toBe("Page not found · Isobar");
    expect(findRoute("/nowhere")).toBeUndefined();
  });
});
