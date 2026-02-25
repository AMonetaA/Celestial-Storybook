"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import cityOptions from "@/data/geo-cities-78707.json";

type CityOption = {
  city: string;
  region: string;
  country: string;
  label: string;
};

type BirthplaceAutocompleteProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  noResultsText: string;
};

const MAX_SUGGESTIONS = 8;
const REMOTE_MIN_QUERY_LENGTH = 2;

type RemoteGeoResult = {
  label?: string;
};

type GeoSearchResponse = {
  ok?: boolean;
  results?: RemoteGeoResult[];
};

function normalize(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "");
}

function scoreOption(option: CityOption, query: string): number {
  const city = normalize(option.city);
  const region = normalize(option.region);
  const country = normalize(option.country);
  const label = normalize(option.label);

  if (city === query) return 0;
  if (city.startsWith(query)) return 1;
  if (city.includes(query)) return 2;
  if (region.startsWith(query) || country.startsWith(query)) return 3;
  if (region.includes(query) || country.includes(query)) return 4;
  if (label.includes(query)) return 5;

  return 9_999;
}

export default function BirthplaceAutocomplete({
  value,
  onChange,
  placeholder,
  noResultsText,
}: BirthplaceAutocompleteProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [remoteLabels, setRemoteLabels] = useState<string[]>([]);
  const [isRemoteLoading, setIsRemoteLoading] = useState(false);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (blurTimerRef.current) {
        clearTimeout(blurTimerRef.current);
      }
    };
  }, []);

  const suggestions = useMemo(() => {
    const query = normalize(value);
    const options = cityOptions as CityOption[];
    const rankedLocal = query
      ? options
          .map((option) => ({ option, score: scoreOption(option, query) }))
          .filter((entry) => entry.score < 9_999)
          .sort((a, b) => a.score - b.score)
          .map((entry) => entry.option.label)
      : options.map((option) => option.label);

    const merged: string[] = [];
    const seen = new Set<string>();

    for (const label of [...remoteLabels, ...rankedLocal]) {
      if (!label || seen.has(label)) {
        continue;
      }

      seen.add(label);
      merged.push(label);

      if (merged.length >= MAX_SUGGESTIONS) {
        break;
      }
    }

    return merged;
  }, [remoteLabels, value]);

  useEffect(() => {
    const query = value.trim();

    if (!query || query.length < REMOTE_MIN_QUERY_LENGTH) {
      setRemoteLabels([]);
      setIsRemoteLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsRemoteLoading(true);

      try {
        const response = await fetch(`/api/geo/search?q=${encodeURIComponent(query)}&limit=8`, {
          signal: controller.signal,
          cache: "no-store",
        });

        if (!response.ok) {
          setRemoteLabels([]);
          return;
        }

        const payload = (await response.json()) as GeoSearchResponse;
        const labels = (payload.results ?? [])
          .map((item) => String(item.label ?? "").trim())
          .filter(Boolean);
        setRemoteLabels(labels);
      } catch {
        if (!controller.signal.aborted) {
          setRemoteLabels([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsRemoteLoading(false);
        }
      }
    }, 250);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [value]);

  const closeDropdown = () => {
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const pickOption = (label: string) => {
    onChange(label);
    closeDropdown();
  };

  return (
    <div className="relative">
      <input
        type="text"
        value={value}
        onFocus={() => setIsOpen(true)}
        onBlur={() => {
          blurTimerRef.current = setTimeout(() => {
            closeDropdown();
          }, 120);
        }}
        onChange={(event) => {
          onChange(event.target.value);
          setIsOpen(true);
          setActiveIndex(-1);
        }}
        onKeyDown={(event) => {
          if (!isOpen) {
            return;
          }

          if (event.key === "ArrowDown") {
            event.preventDefault();
            setActiveIndex((current) => Math.min(current + 1, suggestions.length - 1));
            return;
          }

          if (event.key === "ArrowUp") {
            event.preventDefault();
            setActiveIndex((current) => Math.max(current - 1, 0));
            return;
          }

          if (event.key === "Enter") {
            if (activeIndex >= 0 && suggestions[activeIndex]) {
              event.preventDefault();
              pickOption(suggestions[activeIndex]);
            }
            return;
          }

          if (event.key === "Escape") {
            closeDropdown();
          }
        }}
        placeholder={placeholder}
        className="w-full rounded-md border border-white/20 bg-slate-800/80 px-3 py-2 text-slate-100 outline-none ring-sky-300/70 transition focus:ring-2"
        autoComplete="off"
        required
      />

      {isOpen ? (
        <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-md border border-white/20 bg-slate-900/95 shadow-lg">
          {suggestions.length ? (
            <ul className="max-h-56 overflow-y-auto py-1 text-sm">
              {suggestions.map((label, index) => (
                <li key={label}>
                  <button
                    type="button"
                    onMouseDown={(event) => {
                      event.preventDefault();
                      if (blurTimerRef.current) {
                        clearTimeout(blurTimerRef.current);
                      }
                      pickOption(label);
                    }}
                    className={`w-full px-3 py-2 text-left transition ${
                      index === activeIndex ? "bg-sky-500/35 text-white" : "text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-3 py-2 text-sm text-slate-400">{isRemoteLoading ? "Searching..." : noResultsText}</p>
          )}
        </div>
      ) : null}
    </div>
  );
}
