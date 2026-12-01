import { describe, expect, it } from "vitest";

/**
 * The build imports copies of the design system's generated CSS, because the submodule is
 * private and hosting providers (Vercel) can't clone it. The copies must stay byte-identical
 * to the pinned submodule. When you move the submodule pin, re-copy:
 *   cp vendor/YBZ-Design-System/dist/css/tokens.css src/styles/ybz/tokens.css
 *   cp vendor/YBZ-Design-System/dist/tailwind/theme.css src/styles/ybz/theme.css
 * Skipped where the submodule isn't checked out.
 */
const copies = import.meta.glob<string>("./*.css", { query: "?raw", import: "default", eager: true });
const sources = import.meta.glob<string>(
  ["/vendor/YBZ-Design-System/dist/css/tokens.css", "/vendor/YBZ-Design-System/dist/tailwind/theme.css"],
  { query: "?raw", import: "default", eager: true },
);

const pairs: [name: string, copy: string | undefined, source: string | undefined][] = [
  ["tokens.css", copies["./tokens.css"], sources["/vendor/YBZ-Design-System/dist/css/tokens.css"]],
  ["theme.css", copies["./theme.css"], sources["/vendor/YBZ-Design-System/dist/tailwind/theme.css"]],
];

describe.skipIf(Object.keys(sources).length === 0)("YBZ design system copies", () => {
  it.each(pairs)("%s matches the pinned submodule", (_name, copy, source) => {
    expect(copy).toBeDefined();
    expect(copy).toBe(source);
  });
});
