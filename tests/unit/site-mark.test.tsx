import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { BOOT_MARK_SRC } from "@/components/BootCard";
import { SiteMark } from "@/components/SiteMark";
import { SITE_MARK, SITE_MARK_FILES, siteMarkBody, siteMarkSvg } from "@/lib/site-mark";

const root = process.cwd();

describe("site logo", () => {
  it("keeps the committed SVG files equal to src/lib/site-mark.ts (run bun scripts/brand-marks.ts)", () => {
    for (const [file, make] of Object.entries(SITE_MARK_FILES)) {
      expect(readFileSync(path.join(root, file), "utf8"), file).toBe(make());
    }
  });

  it("stays inside the tile with a margin, optically centered", async () => {
    const { info } = await sharp(Buffer.from(siteMarkSvg("glyph"))).trim().toBuffer({ resolveWithObject: true });
    const left = -(info.trimOffsetLeft ?? 0);
    const top = -(info.trimOffsetTop ?? 0);
    for (const margin of [left, top, SITE_MARK.size - left - info.width, SITE_MARK.size - top - info.height]) {
      expect(margin).toBeGreaterThanOrEqual(16);
      expect(margin).toBeLessThanOrEqual(21);
    }
  });

  it("cuts a transparent gap between the ring and the tail, so it reads on any background and in one color", async () => {
    const { data, info } = await sharp(Buffer.from(siteMarkSvg("mono"))).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const alpha = (x: number, y: number) => data[(Math.round(y) * info.width + Math.round(x)) * 4 + 3];
    const { ring, tail } = SITE_MARK;
    const mid = (tail.half + tail.cut) / 2;
    const u = (ring.inner + ring.outer) / 2;
    for (const v of [mid, -mid]) expect(alpha(ring.x + (u - v) * Math.SQRT1_2, ring.y + (u + v) * Math.SQRT1_2)).toBeLessThan(40);
    expect(alpha(ring.x + u * Math.SQRT1_2, ring.y + u * Math.SQRT1_2)).toBe(255);
    expect(alpha(ring.x - u, ring.y)).toBe(255);
  });

  it("carries no ids, takes the text color inline, and is hidden from assistive tech (the site name sits next to it)", () => {
    expect(siteMarkBody({ tile: { radius: 26 } })).not.toContain("id=");
    const html = renderToStaticMarkup(<SiteMark size={36} />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('fill="currentColor"');
    expect(siteMarkSvg("mono")).not.toContain("#");
    expect(siteMarkSvg("tile")).toContain('aria-label="ShinyQ HQ logo"');
  });

  it("shows the committed tile on the boot card (a file, so the 3D chunk never bundles the mark module)", () => {
    expect(readFileSync(path.join(root, "public", BOOT_MARK_SRC), "utf8")).toBe(SITE_MARK_FILES["public/brand/site-mark.svg"]());
  });
});
