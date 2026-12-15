import type { ReactNode } from "react";

/**
 * A ruled, tabular-figures table (the blog's `prose-table` look) inside its own labelled, focusable scroll region, so a
 * wide table scrolls sideways on a phone while the page does not.
 */
export function ScrollTable({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={`prose-table ${className}`} role="region" aria-label={label} tabIndex={0}>
      <table>{children}</table>
    </div>
  );
}
