import { Suspense, type ComponentType } from "react";
import { createBrowserRouter, type RouteObject } from "react-router";
import { AppShell } from "@/app/layouts/AppShell";
import { NotFound, RouteFallback } from "@/components/layout";
import { APP_ROUTES } from "./routes";

function routeElement(Component: ComponentType) {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Component />
    </Suspense>
  );
}

/** Route objects built from the registry, under the shell, plus the 404 catch-all. */
export function createAppRoutes(): RouteObject[] {
  return [
    {
      element: <AppShell />,
      children: [
        ...APP_ROUTES.map((route): RouteObject =>
          route.path === "/"
            ? { index: true, element: routeElement(route.Component) }
            : { path: route.path, element: routeElement(route.Component) },
        ),
        { path: "*", element: <NotFound /> },
      ],
    },
  ];
}

export function createAppRouter() {
  return createBrowserRouter(createAppRoutes());
}
