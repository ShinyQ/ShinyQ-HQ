# Brand assets

The ShinyQ HQ logo is the **Cut Q** (owner pick, 2026-12-31): a bold ring cut by a cyan slash that is the Q's tail,
flat and in two colors. The **Screen Rover** (the logo from 2026-10-15) stays as the mascot: Ask Rover Assistant and the
3D tower.

| File | Use |
|---|---|
| `site-mark.svg` | App tile (dark rounded square). Same artwork as the favicon `src/app/icon.svg`. |
| `site-mark-glyph.svg` | The logo alone, for dark backgrounds. |
| `site-mark-mono.svg` | One color (`currentColor`, black where nothing sets it): print, stamps, masks. |
| `site-lockup.svg` | Logo plus the "ShinyQ HQ" wordmark (Archivo 800, outlined), for dark backgrounds. |
| `site-lockup-light.svg` | The same lockup for light backgrounds. |
| `rover-mark.svg`, `-glyph`, `-mono` | The mascot: tile, transparent and one color. |
| `kurniadi-photo-*.webp` | The owner's portrait (see `src/lib/brand-photo.ts`). |

Logo palette: ink `#F4F4F5`, cyan `#22D3EE`, tile `#070A16`; on light backgrounds `#0A0A12` and `#0891B2`.
Mascot palette: cyan `#22D3EE`, indigo `#6366F1`, lilac `#A78BFA`, pink `#F472B6`, tile `#070A16`.

Do not edit the SVG files by hand. The geometry lives in `src/lib/site-mark.ts` (logo) and
`src/lib/brand-mark.ts` (mascot); regenerate every file
(including `src/app/icon.svg`, `src/app/apple-icon.png` and `src/app/favicon.ico`) with:

```sh
bun scripts/brand-marks.ts   # the lockups need python3 with fonttools and brotli
```

`tests/unit/site-mark.test.tsx` and `brand-mark.test.tsx` fail when a committed mark differs from its module. In 3D the L1 profile
hologram shows the mascot (`src/experience/floors/lobby/roverMark3d.ts`).
