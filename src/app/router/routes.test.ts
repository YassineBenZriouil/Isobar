import { APP_ROUTES, documentTitleFor, findRoute } from "./routes";

describe("route registry", () => {
  it("lists the six pages in navigation order", () => {
    expect(APP_ROUTES.map((route) => route.path)).toEqual(["/", "/air", "/map", "/history", "/places", "/settings"]);
    expect(APP_ROUTES.map((route) => route.label)).toEqual(["Today", "Air", "Map", "History", "Places", "Settings"]);
  });

  it("keeps every label short enough for the tab bar", () => {
    for (const route of APP_ROUTES) expect(route.label.length).toBeLessThanOrEqual(12);
  });

  it("builds document titles, ignoring a trailing slash", () => {
    expect(documentTitleFor("/")).toBe("Today · Weather");
    expect(documentTitleFor("/air")).toBe("Air quality · Weather");
    expect(documentTitleFor("/history/")).toBe("History · Weather");
    expect(documentTitleFor("/nowhere")).toBe("Page not found · Weather");
    expect(findRoute("/nowhere")).toBeUndefined();
  });
});
