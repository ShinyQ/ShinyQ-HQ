/**
 * The ShinyQ HQ logo (owner pick 2026-12-31, "Cut Q"): a bold ring cut by a cyan slash that is the Q's tail, on a
 * 120 x 120 grid. Flat, two colors, no gradient. The mascot rover keeps its own mark in `src/lib/brand-mark.ts`.
 *
 * One source for every rendering: `scripts/brand-marks.ts` writes the files in `public/brand/` and the app icons,
 * `SiteMark` inlines it, and `tests/unit/site-mark.test.tsx` keeps the committed files equal to it. Pure, no imports.
 */
export const SITE_MARK_COLORS = { ink: "#F4F4F5", inkOnLight: "#0A0A12", accent: "#22D3EE", accentOnLight: "#0891B2", tile: "#070A16" } as const;

export const SITE_MARK = {
  size: 120,
  tileRadius: 26,
  ring: { x: 58, y: 57, outer: 39.5, inner: 22.5 },
  /** Along the 45 degree diagonal from the ring's center: where the slash starts and ends, its half width, and the half width of the cut. */
  tail: { from: 11.3, to: 55.2, half: 7.5, cut: 13.5 },
} as const;

export type SiteMarkVariant = "tile" | "glyph" | "mono";

const f = (n: number) => String(Math.round(n * 100) / 100);

/** A point `u` along the diagonal and `v` across it. */
function at(u: number, v: number): [number, number] {
  const { x, y } = SITE_MARK.ring;
  return [x + (u - v) * Math.SQRT1_2, y + (u + v) * Math.SQRT1_2];
}
const pt = (u: number, v: number) => at(u, v).map(f).join(" ");

/** The ring with its gap as one closed shape, so the gap is transparent on every background. */
export function ringPath(): string {
  const { outer, inner } = SITE_MARK.ring;
  const { cut } = SITE_MARK.tail;
  const o = Math.sqrt(outer ** 2 - cut ** 2);
  const i = Math.sqrt(inner ** 2 - cut ** 2);
  return `M${pt(o, cut)}A${outer} ${outer} 0 1 1 ${pt(o, -cut)}L${pt(i, -cut)}A${inner} ${inner} 0 1 0 ${pt(i, cut)}Z`;
}

export function tailPath(): string {
  const { from, to, half } = SITE_MARK.tail;
  return `M${pt(from, -half)}L${pt(to, -half)}L${pt(to, half)}L${pt(from, half)}Z`;
}

/** The mark's SVG children. No ids, so any number of inline copies can share a page. */
export function siteMarkBody({ ink = SITE_MARK_COLORS.ink, accent = SITE_MARK_COLORS.accent, tile }: { ink?: string; accent?: string; tile?: { radius: number } } = {}): string {
  const { size } = SITE_MARK;
  return (
    (tile ? `<rect width="${size}" height="${size}" rx="${tile.radius}" fill="${SITE_MARK_COLORS.tile}"/>` : "") +
    `<path d="${ringPath()}" fill="${ink}"/><path d="${tailPath()}" fill="${accent}"/>`
  );
}

/** Accessible name of the standalone files (a brand name, the same in both locales). */
export const SITE_MARK_LABEL = "ShinyQ HQ logo";

export function siteMarkSvg(variant: SiteMarkVariant, { tileRadius = SITE_MARK.tileRadius }: { tileRadius?: number } = {}): string {
  const { size } = SITE_MARK;
  const body = variant === "tile" ? siteMarkBody({ tile: { radius: tileRadius } }) : variant === "mono" ? siteMarkBody({ ink: "currentColor", accent: "currentColor" }) : siteMarkBody();
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${SITE_MARK_LABEL}"><title>${SITE_MARK_LABEL}</title>${body}</svg>\n`;
}

/** The SVG files `scripts/brand-marks.ts` writes from this module (repo-relative path to contents). */
export const SITE_MARK_FILES: Readonly<Record<string, () => string>> = {
  "public/brand/site-mark.svg": () => siteMarkSvg("tile"),
  "public/brand/site-mark-glyph.svg": () => siteMarkSvg("glyph"),
  "public/brand/site-mark-mono.svg": () => siteMarkSvg("mono"),
  "src/app/icon.svg": () => siteMarkSvg("tile"),
};
