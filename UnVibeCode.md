# UnVibeCode.md

Rules for AI coding agents. Read before generating any UI. Do not default to anything on this list.

## Banned - Colors

- Purple/indigo→blue gradients (Tailwind `indigo-500` default)
- Cyan/violet neon-on-dark accents
- Gradient text on headings or metrics
- Glassmorphism / blur-as-decoration
- Glow effects on borders or buttons

## Banned - Typography

- Inter, Roboto, Arial, or any system-font default
- Space Grotesk + Instrument Serif combo (the new AI default pairing)
- Serif italics used as "accent" words
- ALL-CAPS section labels

## Banned - Layout

- Centered hero + pill badge above H1
- Three feature cards in a row, icon-on-top
- Cards nested inside cards
- Colored left-border stripe on cards (3-4px accent)
- Numbered step sequences as a default pattern
- Stat banner rows
- Sidebar nav with emoji as icons
- Dark mode as the default unless explicitly requested

## Banned - Components / Style

- Gray 1px border + soft drop shadow as default card style
- shadcn/ui components used unmodified - must customize color tokens, radius, shadow depth
- Identical fade-in on every element
- Bounce/elastic easing on hover or transitions
- Hover states that do nothing (decorative-only interactivity)

## Required instead

- Before writing any UI code, state a real design direction: Swiss/editorial, brutalist, industrial-mono, organic, or clean-product. Commit to it.
- Lock design tokens first: palette (max 3-4 colors), font pairing (not Inter), border-radius scale, shadow depth, motion rules.
- Cards default to borderless unless a border serves a specific purpose.
- One well-orchestrated page-load animation > scattered micro-interactions.
- Check contrast with APCA, not by eye.
- If a pattern from the banned list is the only reasonable option for the use case, say so explicitly and explain why before using it.

## Banned - Punctuation

- Em dashes (—) or en dashes used as sentence breaks - use periods, commas, or parentheses instead
- Applies to all generated text: code comments, UI copy, README content, commit messages

## Banned - Copy

- AI-robotic phrasing: "seamless," "game-changer," "revolutionizes," "effortlessly," "transformative," "unlock," "empower," "streamline," "reimagine"
- Marketing cadence: perfectly parallel triplets, every sentence the same length, em-dash asides, symmetric slogan pairing
- Copy no real customer would say out loud: no contractions, no concrete detail, no specific numbers, no personal stakes, no hesitation
- Unless the string is a documented tagline, write it the way the actual user talks: contractions, one specific detail or number, plain verbs, uneven sentence lengths

## Colors

Always use Global Colors and if there is non that Suites the need add it to the Global Colors Location and call it and work with it

## Self-check before shipping

Run the output against every item above. If 3+ banned patterns are present, it looks vibe-coded. Revise.
