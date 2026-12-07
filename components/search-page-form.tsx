"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

const SUGGESTED_QUERIES = [
  "Answear",
  "Lelosi",
  "Bauer",
  "Lidl",
  "Čedok",
  "Raiffeisenbank",
  "Investice",
  "Cestovní pojištění",
];

export function SearchPageForm({ initialQuery }: { initialQuery: string }) {
  const [value, setValue] = useState(initialQuery);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const submitQuery = (raw: string) => {
    const q = raw.trim();
    startTransition(() => {
      router.push(q ? `/hledani?q=${encodeURIComponent(q)}` : "/hledani");
    });
  };

  return (
    <div className="mb-8 max-w-2xl">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitQuery(value);
        }}
        className="relative flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm focus-within:border-green focus-within:ring-4 focus-within:ring-green/15 transition-all"
      >
        <label htmlFor="search-page-input" className="sr-only">
          Hledat obchod, bonus nebo článek
        </label>
        <div className="pl-3 flex items-center justify-center shrink-0">
          {isPending ? (
            <progress aria-label="Hledám" className="ziskly-spinner" />
          ) : (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2}
              stroke="currentColor"
              aria-hidden="true"
              className="w-5 h-5 text-slate-400"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z"
              />
            </svg>
          )}
        </div>

        <input
          id="search-page-input"
          name="q"
          type="search"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Např. Answear, Lelosi, Lidl, Čedok, Raiffeisenbank…"
          className="w-full bg-transparent px-2 py-2.5 text-sm sm:text-base font-medium text-navy placeholder:text-slate-400 focus:outline-none focus-visible:outline-none"
        />

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-green px-5 py-2.5 text-sm font-bold text-navy hover:bg-green-light disabled:opacity-70 transition-colors cursor-pointer"
        >
          {isPending ? "Hledám…" : "Hledat"}
        </button>
      </form>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-semibold text-slate-400 mr-1">
          Rychlé tipy:
        </span>
        {SUGGESTED_QUERIES.map((chip) => (
          <button
            key={chip}
            type="button"
            disabled={isPending}
            onClick={() => {
              setValue(chip);
              submitQuery(chip);
            }}
            className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600 hover:border-green/50 hover:bg-emerald-50/60 hover:text-navy transition-colors cursor-pointer"
          >
            {chip}
          </button>
        ))}
      </div>
    </div>
  );
}
