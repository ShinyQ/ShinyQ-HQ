/**
 * Minimal read-only .xlsx reader for scripts: cell values (cached formula results included) by sheet name. Enough for
 * the owner's financial model; charts, styles and drawings are ignored.
 */
import { readFileSync } from "node:fs";
import { unzipSync, strFromU8 } from "fflate";

export type CellValue = string | number | null;

export interface Sheet {
  name: string;
  rowCount: number;
  /** Value of the cell at a 1-based row and column. */
  get(row: number, col: number): CellValue;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e: string) =>
    e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENTITIES[e.toLowerCase()],
  );

/** Text of every <t> inside a fragment (plain or rich text runs). */
const runs = (xml: string) => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => decode(m[1])).join("");

function colIndex(ref: string): number {
  const letters = /^[A-Z]+/.exec(ref)![0];
  return letters.split("").reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
}

export function readXlsx(file: string): Map<string, Sheet> {
  const zip = unzipSync(new Uint8Array(readFileSync(file)));
  const text = (p: string) => (zip[p] ? strFromU8(zip[p]) : "");
  const shared = [...text("xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => runs(m[1]));
  const attr = (tag: string, name: string) => new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1] ?? "";
  const rels = new Map([...text("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\b[^>]*>/g)].map((m) => [attr(m[0], "Id"), attr(m[0], "Target")]));
  const sheets = new Map<string, Sheet>();
  for (const m of text("xl/workbook.xml").matchAll(/<sheet\b[^>]*>/g)) {
    const name = decode(attr(m[0], "name"));
    const target = (rels.get(attr(m[0], "r:id")) ?? "").replace(/^\/?(xl\/)?/, "");
    const xml = text(`xl/${target}`);
    const cells = new Map<string, CellValue>();
    let rowCount = 0;
    for (const c of xml.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = c[1];
      const ref = /\br="([A-Z]+)(\d+)"/.exec(attrs);
      if (!ref) continue;
      const row = Number(ref[2]);
      rowCount = Math.max(rowCount, row);
      const body = c[2] ?? "";
      const type = /\bt="([^"]+)"/.exec(attrs)?.[1];
      const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
      let value: CellValue = null;
      if (type === "s" && v !== undefined) value = shared[Number(v)] ?? null;
      else if (type === "inlineStr") value = runs(body);
      else if (type === "str" && v !== undefined) value = decode(v);
      else if (type === "b" && v !== undefined) value = v === "1" ? "Yes" : "No";
      else if (type === "e") value = null;
      else if (v !== undefined) value = Number(v);
      cells.set(`${row}:${colIndex(ref[1])}`, value === "" ? null : value);
    }
    sheets.set(name, { name, rowCount, get: (row, col) => cells.get(`${row}:${col}`) ?? null });
  }
  return sheets;
}
