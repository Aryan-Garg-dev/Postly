# Fonts for generated covers and social cards

Used by `lib/thumbnail.tsx` (next/og / Satori, which needs TTF or OTF, not WOFF2).

| File | Family | License |
| --- | --- | --- |
| Newsreader-Bold.ttf, Newsreader-SemiBoldItalic.ttf | [Newsreader](https://fonts.google.com/specimen/Newsreader) | SIL Open Font License 1.1 |
| JetBrainsMono-Medium.ttf | [JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono) | SIL Open Font License 1.1 |
| Inter-SemiBold.ttf | [Inter](https://fonts.google.com/specimen/Inter) | SIL Open Font License 1.1 |

They are listed in `outputFileTracingIncludes` in `next.config.ts` so they ship with the serverless functions.
