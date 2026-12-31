import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProjectPlaceholder, projectInitials } from "@/components/page/ProjectPlaceholder";

describe("ProjectPlaceholder", () => {
  it("takes initials from the first two significant words", () => {
    expect(projectInitials("Digital Banking Integrations")).toBe("DB");
    expect(projectInitials("Event Ticket Marketplace Backend")).toBe("ET");
    expect(projectInitials("E-Commerce for Digital Products and Training")).toBe("ED");
    expect(projectInitials("S&P 500 Stock Allocation Optimizer")).toBe("SP");
    expect(projectInitials("Optimasi Alokasi Saham S&P 500")).toBe("OA");
    expect(projectInitials("Integrasi Perbankan Digital")).toBe("IP");
    expect(projectInitials("Sentiboard: IndoBERT University Sentiment Dashboard")).toBe("SI");
  });

  it("is decorative, local and wing tinted", () => {
    const html = renderToStaticMarkup(<ProjectPlaceholder title="Digital Banking Integrations" wing="software" size="row" />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('data-wing="software"');
    expect(html).toContain("data-project-placeholder");
    expect(html).toContain(">DB<");
    expect(html).not.toMatch(/<img|url\((?!#)|https?:/);
  });

  it("renders the card size with the larger glyph and initials", () => {
    const card = renderToStaticMarkup(<ProjectPlaceholder title="Digital Banking Integrations" wing="data" size="card" />);
    const row = renderToStaticMarkup(<ProjectPlaceholder title="Digital Banking Integrations" wing="data" size="row" />);
    expect(card).toContain("pv-ph-card");
    expect(card).toContain(">DB<");
    expect(card).toContain('width="56"');
    expect(row).toContain('width="30"');
    expect(card).not.toContain("pv-ph-row");
  });

  it("carries no ids, so any number of placeholders can share a page", () => {
    expect(renderToStaticMarkup(<ProjectPlaceholder title="Alpha Beta" wing="ai" size="film" />)).not.toMatch(/\sid="/);
  });
});
