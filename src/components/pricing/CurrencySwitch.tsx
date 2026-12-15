"use client";

import { useEffect, useState } from "react";

/** localStorage key of the visitor's chosen currency on the pricing page. */
export const CURRENCY_STORAGE_KEY = "hq:currency";

type Currency = "usd" | "idr";
const isCurrency = (value: unknown): value is Currency => value === "usd" || value === "idr";

/**
 * USD / IDR segmented control of the pricing page. The server renders every amount in both currencies and the
 * section's `data-currency` (the locale's default) picks one with CSS, so the page reads right without JS; this island
 * only flips that attribute and remembers the choice.
 */
export function CurrencySwitch({ target, initial, label }: { target: string; initial: Currency; label: string }) {
  const [currency, setCurrency] = useState<Currency>(initial);

  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(CURRENCY_STORAGE_KEY);
    } catch {
      // Storage can be unavailable (private mode): keep the locale's default.
    }
    // Restore the remembered choice once, after hydration (the server cannot know it).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isCurrency(stored)) setCurrency(stored);
  }, []);

  useEffect(() => {
    document.getElementById(target)?.setAttribute("data-currency", currency);
  }, [target, currency]);

  const choose = (next: Currency) => {
    setCurrency(next);
    try {
      localStorage.setItem(CURRENCY_STORAGE_KEY, next);
    } catch {
      // The switch still works for this visit.
    }
  };

  return (
    <div role="group" aria-label={label} className="flex overflow-hidden rounded-lg border border-line">
      {(["usd", "idr"] as const).map((c) => {
        const active = c === currency;
        return (
          <button
            key={c}
            type="button"
            aria-pressed={active}
            onClick={() => choose(c)}
            className={`inline-flex min-h-11 min-w-14 items-center justify-center px-3 text-sm transition-colors ${
              active ? "bg-ink text-void" : "text-ink-2 hover:text-ink"
            }`}
          >
            {c.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}
