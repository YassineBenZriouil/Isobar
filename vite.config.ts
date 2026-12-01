import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { readFileSync } from "node:fs";
import { configDefaults, defineConfig } from "vitest/config";

const pkg: unknown = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));
const version = typeof pkg === "object" && pkg !== null && "version" in pkg && typeof pkg.version === "string" ? pkg.version : "0.0.0";

const nodeModules = (packages: string) => new RegExp(`[\\\\/]node_modules[\\\\/](${packages})[\\\\/]`);

const MAPLIBRE_MODULES = nodeModules(
  "maplibre-gl|@maplibre|@mapbox|bidi-js|earcut|gl-matrix|kdbush|murmurhash-js|pbf|potpack|quickselect|tinyqueue|zustand",
);
const CHART_MODULES = nodeModules(
  "recharts|victory-vendor|d3-[^\\\\/]+|internmap|@reduxjs|redux|redux-thunk|reselect|immer|react-redux|es-toolkit|decimal\\.js-light|eventemitter3|tiny-invariant",
);

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: { __APP_VERSION__: JSON.stringify(version) },
  build: {
    rolldownOptions: {
      output: {
        // Vendor chunks change less often than app code, so they stay cached across releases.
        // Recharts and its d3 / Redux dependencies are shared by the chart pages; MapLibre and
        // its tile-parsing dependencies load only with the lazy map page.
        // Lucide icons are imported one by one, so only the icons in use land in `vendor`.
        codeSplitting: {
          groups: [
            { name: "maplibre", test: MAPLIBRE_MODULES, priority: 20 },
            { name: "charts", test: CHART_MODULES, priority: 10 },
            // Everything else from node_modules (React, the router, TanStack Query, Zod, Lucide).
            { name: "vendor", test: /[\\/]node_modules[\\/]/, priority: 0 },
          ],
        },
      },
    },
    // MapLibre GL alone is about 1 MB minified and loads only with the map page; the limit
    // sits just above that chunk so any other oversized chunk still warns.
    chunkSizeWarningLimit: 1100,
  },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    // Only the design-system copies are read (raw) by a test; all other CSS stays off in tests.
    css: { include: [/src\/styles\/ybz\/.*\.css/, /vendor\/YBZ-Design-System\/dist\/.*\.css/] },
    exclude: [...configDefaults.exclude, "vendor/**"],
  },
});
