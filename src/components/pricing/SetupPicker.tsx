"use client";

import { useState, type ReactNode } from "react";
import { Money } from "@/components/pricing/Money";
import { formatCompact } from "@/lib/pricing-format";
import { computeSetup, defaultChoice, SIZES, vectorsFor, withHost, type SetupChoice, type SetupModel, type SetupResult, type Size } from "@/lib/pricing-setup";

export interface PickerOption {
  id: string;
  label: string;
  text: string;
  /** Logo path under public/, null for a text-only name. */
  logo: string | null;
}

type Amounts = { usd: string; idr: string };
export type Totals = Record<keyof SetupResult["usd"], Amounts>;

interface Props {
  model: SetupModel;
  locale: "en" | "id";
  hosts: PickerOption[];
  sizes: Record<Size, { label: string; text: string }>;
  vectors: PickerOption[];
  models: PickerOption[];
  extras: { id: string; label: string; text: string; price: Amounts; monthly: Amounts | null }[];
  labels: Record<"host" | "size" | "customize" | "customizeHint" | "vector" | "model" | "extras" | "build" | "monthly" | "firstYear" | "firstYearNote" | "result" | "perMonth", string>;
  /** The default setup's totals, formatted by the server: the page reads right without JS and hydrates without a mismatch. */
  initial: Totals;
}

const option = "relative flex cursor-pointer items-start gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4 transition-colors hover:border-line-2 has-checked:border-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink";
const input = "mt-1 size-4 shrink-0 accent-ink";

function Group({ legend, columns, children }: { legend: string; columns: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="pv-row-title">{legend}</legend>
      <div className={`mt-3 grid gap-3 ${columns}`}>{children}</div>
    </fieldset>
  );
}

function Label({ label, text, logo }: { label: string; text: string; logo?: string | null }) {
  return (
    <span className="min-w-0">
      <span className="flex items-center gap-2 text-ink">
        {logo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt="" width={20} height={20} loading="lazy" decoding="async" className="size-5 shrink-0 object-contain" />
        )}
        {label}
      </span>
      <span className="mt-1 block text-sm text-ink-2">{text}</span>
    </span>
  );
}

/**
 * The setup picker: two visible questions (where it runs, how busy it is) and one closed fold for the rest. Every price
 * comes prepared from the server; `computeSetup` adds the chosen parts, the same function the server uses.
 */
export function SetupPicker({ model, locale, hosts, sizes, vectors, models, extras, labels, initial }: Props) {
  const [choice, setChoice] = useState<SetupChoice>(() => defaultChoice(model));
  const [touched, setTouched] = useState(false);
  const change = (next: SetupChoice) => {
    setChoice(next);
    setTouched(true);
  };

  const result = touched ? computeSetup(model, choice) : null;
  const total = (key: keyof Totals): Amounts => (result ? { usd: formatCompact(result.usd[key], "usd", locale), idr: formatCompact(result.idr[key], "idr", locale) } : initial[key]);
  const allowed = new Set(vectorsFor(model, choice.host).map((v) => v.id));
  const radios = (name: string, options: PickerOption[], value: string | null, onPick: (id: string) => void) =>
    options.map((o) => (
      <label key={o.id} className={option}>
        <input type="radio" name={name} value={o.id} checked={o.id === value} onChange={() => onPick(o.id)} className={input} />
        <Label {...o} />
      </label>
    ));

  return (
    <div className="grid gap-8" data-testid="setup-picker">
      <Group legend={labels.host} columns="sm:grid-cols-2">
        {radios("setup-host", hosts, choice.host, (id) => change(withHost(model, choice, id)))}
      </Group>
      <Group legend={labels.size} columns="sm:grid-cols-3">
        {radios("setup-size", SIZES.map((s) => ({ id: s, logo: null, ...sizes[s] })), choice.size, (id) => change({ ...choice, size: id as Size }))}
      </Group>

      <details className="group/fold border-y border-line" data-testid="setup-customize">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 [&::-webkit-details-marker]:hidden">
          <span>
            <span className="pv-row-title block">{labels.customize}</span>
            <span className="pv-small text-ink-2">{labels.customizeHint}</span>
          </span>
          <span aria-hidden="true" className="text-ink-3 group-open/fold:rotate-90">
            ›
          </span>
        </summary>
        <div className="grid gap-8 pt-2 pb-8">
          {extras.length > 0 && (
            <Group legend={labels.extras} columns="">
              {extras.map((e) => (
                <label key={e.id} className={option}>
                  <input
                    type="checkbox"
                    name="setup-extra"
                    value={e.id}
                    checked={choice.extras.includes(e.id)}
                    onChange={(event) => change({ ...choice, extras: event.target.checked ? [...choice.extras, e.id] : choice.extras.filter((x) => x !== e.id) })}
                    className={input}
                  />
                  <Label label={e.label} text={e.text} />
                  <span className="ml-auto shrink-0 text-right text-ink">
                    + <Money amounts={e.price} />
                    {e.monthly && (
                      <span className="block text-sm text-ink-2">
                        + <Money amounts={e.monthly} suffix={labels.perMonth} />
                      </span>
                    )}
                  </span>
                </label>
              ))}
            </Group>
          )}
          {models.length > 0 && (
            <Group legend={labels.model} columns="sm:grid-cols-2">
              {radios("setup-model", models, choice.model, (id) => change({ ...choice, model: id }))}
            </Group>
          )}
          {vectors.length > 0 && (
            <Group legend={labels.vector} columns="sm:grid-cols-2">
              {radios(
                "setup-vector",
                vectors.filter((v) => allowed.has(v.id)),
                choice.vector,
                (id) => change({ ...choice, vector: id }),
              )}
            </Group>
          )}
        </div>
      </details>

      <div role="status" aria-label={labels.result} className="sticky bottom-0 z-10 -mx-1 border-t border-line-2 bg-void px-1 py-4" data-testid="setup-result">
        <dl className="grid grid-cols-3 gap-4">
          {(["build", "monthly", "firstYear"] as const).map((key) => (
            <div key={key} data-total={key}>
              <dt className="pv-meta">{labels[key]}</dt>
              <dd className="pv-num mt-1 text-xl text-ink sm:text-3xl">
                <Money amounts={total(key)} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="pv-small -mt-4 text-ink-2">{labels.firstYearNote}</p>
    </div>
  );
}
