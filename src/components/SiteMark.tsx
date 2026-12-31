import { SITE_MARK, siteMarkBody } from "@/lib/site-mark";

/**
 * The site logo inline (`src/lib/site-mark.ts`), without a background: the ring takes the text color, so a parent can
 * tint it on hover. No hooks, so server and client components can render it. Decorative: the site name or a title
 * always sits next to it.
 */
export function SiteMark({ size, className }: { size: number; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox={`0 0 ${SITE_MARK.size} ${SITE_MARK.size}`}
      className={className}
      data-site-mark=""
      dangerouslySetInnerHTML={{ __html: siteMarkBody({ ink: "currentColor" }) }}
    />
  );
}
