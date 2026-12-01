# Isobar brand

Isobar is a client-only weather app in the YBZ family (Life Toolbox, FlipClock, Quarry, Beast Base). It uses the YBZ Design System unchanged: black, white and greys, flat surfaces, one colour reserved for errors. This document covers what is specific to Isobar: the name, the voice, the mark, the icon files and the one decorative motion. Everything else is in `vendor/YBZ-Design-System/DESIGN.md`.

## 1. Name and idea

**Isobar** (noun): a line on a weather chart joining places of equal atmospheric pressure. Closed, nested isobars mark a high or a low, and how closely they are spaced shows how strong the wind is. The app does the same job for one place: it turns the providers' numbers into a reading you can take in at a glance.

Like Quarry and Hermit, it is one word with a second meaning. The idea shows in the mark only. There are no brand colours, textures or illustrations: the data is the hero.

### Tagline

> **Isobar: the weather, read plainly.**

The tagline follows the family's "Name: tagline" form. It appears in the page description (`index.html`), the web app manifest, the About page and the README.

## 2. Personality: calm instrument

Isobar talks like a good barometer: precise, plain and never alarmist. It sits in the same family as Quarry's "skilled tradesperson" and follows `vendor/YBZ-Design-System/docs/content/voice-and-tone.md`.

- **Numbers first, then one short sentence.** The reading is the message; the sentence only says what it means.
- **Forecasts are forecasts.** Say "likely", "expected" and "forecast". Never state the future as fact.
- **No jokes, hype or exclamation marks.** No "Oops", no emoji, no marketing words.
- **Errors say what happened, then what to do,** and never blame the user. The shared copy lives in `@/lib/queryCopy`.
- **Honest about limits.** If a provider does not supply something, say it is not available. Never fill the gap.
- Sentence case, British English ("favourites", "colour"), digits for numbers, a space before units ("12 km/h"), none before "%".

| Do (strings the app ships) | Don't |
|---|---|
| "Rain likely from 15:00" | "Grab your umbrella, it's going to pour!" |
| "Wind picking up by 18:00" · "From 12 km/h now to about 35 km/h." | "Brace yourself for a wild ride" |
| "The UV index is expected to peak at 7. The WHO advises sun protection from 6." | "Scorching sun today ☀️" |
| "Couldn't reach the weather service to load the forecast." · "Check your connection and try again." | "Oops! Something went wrong" |
| "Pollen covers Europe only. Elsewhere it shows as not available." | "Pollen data coming soon" |
| "There are no weather alerts. None of these providers supplies official warnings." | "Stay safe out there" |

## 3. The mark

Three nested, slightly irregular closed loops around a low, set off-centre like a pressure system on a synoptic chart. The innermost loop sits towards the upper left, where the lines are closest (the steep side of the gradient); the outer loops widen into a shallow trough towards the lower right. The loops are smooth and geometric, not hand-drawn: calm, like Quarry's slabs, and never a target, a fingerprint or an egg.

### Construction

| Property | Full mark | Compact mark |
|---|---|---|
| Grid | 24 × 24 viewBox, artwork inside 2–22 | same |
| Loops | 3 closed loops | 2 closed loops plus a centre dot (r 1.5) |
| Stroke | 1.5 units | 1.75 units |
| Joins and caps | round | round |
| Fill | none (the dot is filled) | none (the dot is filled) |
| Form | ovals at about 1.12 : 0.94, tilted 35° anticlockwise; the outer two carry a trough towards the lower right | same geometry, the middle loop dropped |
| Clear gap between loops | at least 1.1 units | at least 1.3 units |
| Use from | 24 px | 16 px (below 24 px three loops run together) |

The paths were generated from one shared shape function, so every loop is a contour of the same field rather than a scaled copy, then rounded to two decimals. The source of truth is `src/components/brand/Logo.tsx`; `public/favicon.svg` repeats the compact paths.

### Lockup and wordmark

The lockup is the mark followed by the lowercase wordmark **isobar** in the system UI font (`font-sans`), weight 600 (`font-semibold`), display tracking (`tracking-display`, −0.03em), with a gap of 0.35em. The mark is 1.3em tall, so the type role sets the size of both (`IsobarLogo`, default `text-heading`).

The desktop sidebar keeps the YBZ `app-title` role: the compact mark at 16 px beside "Isobar", rendered uppercase (ISOBAR) by the role's style, not by the source string. The whole row is the Home link, and the mark follows the title's colour states because it is `currentColor`.

### Rules

- **Black or white only.** In the app the mark is `currentColor` and takes its text's token colour (`text.ghost` in the sidebar at rest, `text.primary` on hover). Standalone files use `#1d1d1f` on light and `#ffffff` on dark. Never colour it, outline it, add a shadow or gradient, or fill the loops.
- **Clear space:** at least ¼ of the mark's height on every side.
- **Minimum sizes:** 16 px for the compact mark, 24 px for the full mark, 96 px wide for the lockup.
- Do not redraw, rotate, stretch or re-space the loops, and do not add a fourth loop.
- Decorative uses are `aria-hidden`. Where the mark stands alone as the name, pass `title` so it is `role="img"` with that accessible name.

### Components

```tsx
import { IsobarLogo, IsobarMark } from "@/components/brand";

<IsobarMark size={16} />                 // compact (picked automatically below 24 px), aria-hidden
<IsobarMark size={32} title="Isobar" />  // full, role="img" named "Isobar"
<IsobarLogo />                            // mark + "isobar", text-heading
<IsobarLogo className="text-title" />    // smaller lockup
```

## 4. Icon files

| File | What |
|---|---|
| `public/favicon.svg` | Compact mark. An inner `@media (prefers-color-scheme: dark)` swaps the stroke and dot from `#1d1d1f` to `#ffffff`, the same pattern as Beast Base's favicon |
| `public/apple-touch-icon.png` | 180 × 180, full mark in white on a full-bleed `#000000` square (iOS rounds the corners) |
| `public/icon-512.png` | 512 × 512, same artwork; listed in the manifest as `any` and `maskable` (the mark fills the middle 60 %, inside the maskable safe zone) |
| `public/manifest.webmanifest` | Name and short name "Isobar", the tagline as description, background and theme colour `#000000` (the dark page colour) |

The PNGs are rendered from the SVG paths with Playwright, not drawn by hand. To change the mark, change the paths in `Logo.tsx` and `favicon.svg` together and re-render both PNGs. The hex values in these static files are the only hex outside the pre-paint script and `THEME_COLOR`, because they render outside the app's CSS.

## 5. Signature motion: Threads

The YBZ system has no decorative motion. Each family product makes one documented exception in its home screen (Life Toolbox's NeonGlyphs, Beast Base's DomeGallery). Isobar's is **React Bits Threads**, behind the Today current-conditions card, driven by the live wind.

- **What it shows.** Fine lines drifting in the direction the wind blows towards (the meteorological direction + 180°, north up). Mean speed sets the drift, from about 0.1 when calm to a cap near gale force, and the gust spread (gusts minus mean speed) sets how ragged the lines are, so gusty air looks frayed. With no wind reading it shows neutral defaults, paused.
- **Where.** Only behind the Today current-conditions card, never on other pages or cards. The card's text stays on a layer above it, and the lines are faint enough that the text keeps AA contrast.
- **Colour.** One token colour, `--c-text-1`, read with `getComputedStyle` and re-read when the theme changes, because WebGL cannot read CSS variables. No hex and no hue.
- **Accessibility.** Decorative: `aria-hidden`, `pointer-events: none`, mouse interaction off. The wind is already stated in text on the card, so there is no screen-reader alternative.
- **Reduced motion.** Under `prefers-reduced-motion: reduce` it renders one still frame. It also pauses when the card is off-screen (IntersectionObserver) and when the tab is hidden.
- **Cost.** Plain WebGL2, no dependency, lazy-loaded with `React.lazy` so it stays out of the main chunk. Without WebGL2 it renders nothing.
- **Code.** `src/components/reactbits/Threads.tsx` (the ported component, with a header recording the source and every change), `src/features/current-weather/windToThreads.ts` (the pure wind-to-props mapping, unit-tested) and `src/features/current-weather/WindThreads.tsx`.

This is the one sanctioned decorative motion. Do not add others, and do not reuse Threads elsewhere.
