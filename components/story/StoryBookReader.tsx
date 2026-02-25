"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { calculateYearPillar, type ElementsGridItem, type PillarKey } from "@/lib/bazi";
import type {
  StoryStartRequest,
  StoryStartResponse,
  StoryYearPage,
  StoryYearResponse,
} from "@/lib/story";

type StoryBookReaderProps = {
  birth: StoryStartRequest;
  t: (key: string) => string;
};

type TurnPhase = "idle" | "exit-next" | "exit-prev" | "enter-next" | "enter-prev";

type PillarIconGroup = {
  key: PillarKey;
  stemIcon: string;
  branchIcon: string;
};

const PILLAR_ORDER: PillarKey[] = ["year", "month", "day", "hour"];

function iconPath(element: string, yinYang: string): string {
  return `/assets/elements/${element}_${yinYang}.png`;
}

function tWithFallback(t: (key: string) => string, key: string, fallback: string): string {
  const resolved = t(key);
  return resolved === key ? fallback : resolved;
}

function pillarLabel(t: (key: string) => string, key: PillarKey): string {
  if (key === "year") return tWithFallback(t, "story.pillarYear", "Year");
  if (key === "month") return tWithFallback(t, "story.pillarMonth", "Month");
  if (key === "day") return tWithFallback(t, "story.pillarDay", "Day");

  return tWithFallback(t, "story.pillarHour", "Hour");
}

function findIcon(items: ElementsGridItem[], pillar: PillarKey, slot: "stem" | "branch"): string {
  return items.find((item) => item.pillar === pillar && item.slot === slot)?.iconPath ?? iconPath("earth", "yin");
}

export default function StoryBookReader({ birth, t }: StoryBookReaderProps) {
  const router = useRouter();
  const [story, setStory] = useState<StoryStartResponse | null>(null);
  const [index, setIndex] = useState(0);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [turnPhase, setTurnPhase] = useState<TurnPhase>("idle");
  const turnTimersRef = useRef<number[]>([]);

  const yearPages = story?.years ?? [];
  const totalPages = 1 + yearPages.length;
  const activeYear = index > 0 ? yearPages[index - 1] : undefined;
  const activeYearLoaded = Boolean(activeYear?.paintingUrlOrData && activeYear?.readingText);
  const isCurrentPageLoading = loadingKey === "life" || (activeYear ? loadingKey === `year-${activeYear.year}` : false);
  const isTurning = turnPhase !== "idle";

  const clearTurnTimers = useCallback(() => {
    for (const timerId of turnTimersRef.current) {
      window.clearTimeout(timerId);
    }
    turnTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearTurnTimers();
    };
  }, [clearTurnTimers]);

  const requestInitStory = useCallback(async () => {
    setIsBootstrapping(true);
    setError(null);

    try {
      const response = await fetch("/api/story", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(birth),
      });

      if (!response.ok) {
        throw new Error("Failed to load initial story.");
      }

      const payload = (await response.json()) as StoryStartResponse;
      setStory(payload);
      setIndex(0);
    } catch {
      setError(t("story.loadError"));
    } finally {
      setIsBootstrapping(false);
    }
  }, [birth, t]);

  const updateYearInState = useCallback((page: StoryYearResponse) => {
    setStory((current) => {
      if (!current) {
        return current;
      }

      return {
        ...current,
        years: current.years.map((yearEntry) =>
          yearEntry.year === page.year ? { ...yearEntry, ...page } : yearEntry,
        ),
      };
    });
  }, []);

  const generateYearPage = useCallback(
    async (year: number, force = false) => {
      if (!story) {
        return;
      }

      const existing = story.years.find((entry) => entry.year === year);

      if (!force && existing?.paintingUrlOrData && existing?.readingText) {
        return;
      }

      setLoadingKey(`year-${year}`);
      setError(null);

      try {
        const response = await fetch("/api/story/year", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ ...birth, year }),
        });

        if (!response.ok) {
          throw new Error("Failed to generate year page.");
        }

        const payload = (await response.json()) as StoryYearResponse;
        updateYearInState(payload);
      } catch {
        setError(t("story.yearError"));
      } finally {
        setLoadingKey((current) => (current === `year-${year}` ? null : current));
      }
    },
    [birth, story, t, updateYearInState],
  );

  const regenerateCurrentPage = useCallback(async () => {
    if (!story) {
      return;
    }

    if (index === 0) {
      setLoadingKey("life");
      setError(null);

      try {
        const response = await fetch("/api/story", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(birth),
        });

        if (!response.ok) {
          throw new Error("Failed to regenerate life page.");
        }

        const payload = (await response.json()) as StoryStartResponse;
        setStory((current) => {
          if (!current) {
            return payload;
          }

          const prefilledMap = new Map<number, StoryYearPage>(
            payload.years
              .filter((year) => year.paintingUrlOrData && year.readingText)
              .map((year) => [year.year, year]),
          );

          return {
            ...current,
            chart: payload.chart,
            elementsGrid: payload.elementsGrid,
            life: payload.life,
            years: current.years.map((year) => prefilledMap.get(year.year) ?? year),
          };
        });
      } catch {
        setError(t("story.regenerateError"));
      } finally {
        setLoadingKey(null);
      }

      return;
    }

    if (activeYear) {
      await generateYearPage(activeYear.year, true);
    }
  }, [activeYear, birth, generateYearPage, index, story, t]);

  useEffect(() => {
    void requestInitStory();
  }, [requestInitStory]);

  useEffect(() => {
    if (!story || index === 0 || !activeYear) {
      return;
    }

    if (activeYear.paintingUrlOrData && activeYear.readingText) {
      return;
    }

    void generateYearPage(activeYear.year);
  }, [activeYear, generateYearPage, index, story]);

  const pageMeta = useMemo(() => {
    if (index === 0) {
      return {
        heading: t("story.lifeOverview"),
        yearHint: t("story.lifeOverview"),
      };
    }

    return {
      heading: `${t("story.year")} ${activeYear?.year ?? ""}`,
      yearHint: `${activeYear?.year ?? ""}`,
    };
  }, [activeYear?.year, index, t]);

  const natalPillarIcons = useMemo((): PillarIconGroup[] => {
    if (!story) {
      return [];
    }

    return PILLAR_ORDER.map((key) => ({
      key,
      stemIcon: findIcon(story.elementsGrid, key, "stem"),
      branchIcon: findIcon(story.elementsGrid, key, "branch"),
    }));
  }, [story]);

  const annualIcons = useMemo(() => {
    if (!activeYear) {
      return null;
    }

    const pillar = calculateYearPillar(activeYear.year);

    return {
      stem: iconPath(pillar.stem.element, pillar.stem.yinYang),
      branch: iconPath(pillar.branch.element, pillar.branch.yinYang),
    };
  }, [activeYear]);

  const requestTurn = useCallback(
    (direction: "next" | "prev") => {
      if (isTurning) {
        return;
      }

      if (direction === "next" && index >= totalPages - 1) {
        return;
      }

      if (direction === "prev" && index <= 0) {
        return;
      }

      clearTurnTimers();

      const targetIndex = direction === "next" ? index + 1 : index - 1;
      setTurnPhase(direction === "next" ? "exit-next" : "exit-prev");

      const exitTimer = window.setTimeout(() => {
        setIndex(targetIndex);
        setTurnPhase(direction === "next" ? "enter-next" : "enter-prev");

        const enterTimer = window.setTimeout(() => {
          setTurnPhase("idle");
        }, 340);

        turnTimersRef.current.push(enterTimer);
      }, 240);

      turnTimersRef.current.push(exitTimer);
    },
    [clearTurnTimers, index, isTurning, totalPages],
  );

  const paintingUrlOrData =
    index === 0 ? story?.life.paintingUrlOrData : activeYear?.paintingUrlOrData ?? story?.life.paintingUrlOrData;
  const readingText = index === 0 ? story?.life.readingText ?? "" : activeYear?.readingText ?? "";
  const isMissingYearContent = index > 0 && !activeYearLoaded;
  const backToInputText = t("story.backToInput");
  const backToInputLabel = backToInputText === "story.backToInput" ? "Back to Input" : backToInputText;
  const yearEnergyLabel = tWithFallback(t, "story.yearEnergy", "Year Energy");

  if (isBootstrapping) {
    return (
      <section className="relative z-10 mx-auto mt-6 w-full max-w-5xl rounded-2xl border border-white/15 bg-slate-900/75 p-6 text-slate-100 shadow-xl backdrop-blur">
        <p className="text-sm text-slate-300">{t("story.loading")}</p>
      </section>
    );
  }

  if (!story) {
    return (
      <section className="relative z-10 mx-auto mt-6 w-full max-w-5xl rounded-2xl border border-white/15 bg-slate-900/75 p-6 text-slate-100 shadow-xl backdrop-blur">
        <p className="text-sm text-rose-200">{error ?? t("story.loadError")}</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              void requestInitStory();
            }}
            className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-sky-400"
          >
            {t("story.retry")}
          </button>
          <button
            type="button"
            onClick={() => {
              router.push("/?openForm=1");
            }}
            className="rounded-lg border border-white/20 px-4 py-2 text-sm transition hover:bg-white/10"
          >
            {backToInputLabel}
          </button>
        </div>
      </section>
    );
  }

  const turnAnimationClass =
    turnPhase === "exit-next"
      ? "storybook-page-exit-next"
      : turnPhase === "enter-next"
        ? "storybook-page-enter-next"
        : turnPhase === "exit-prev"
          ? "storybook-page-exit-prev"
          : turnPhase === "enter-prev"
            ? "storybook-page-enter-prev"
            : "";

  return (
    <section className="relative z-10 mx-auto mt-6 w-full max-w-5xl rounded-2xl border border-white/15 bg-slate-900/75 p-6 text-slate-100 shadow-xl backdrop-blur">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs uppercase tracking-[0.18em] text-sky-200/90">{pageMeta.heading}</p>
        <button
          type="button"
          onClick={() => {
            router.push("/?openForm=1");
          }}
          className="rounded-lg border border-white/20 px-3 py-1.5 text-xs transition hover:bg-white/10"
        >
          {backToInputLabel}
        </button>
      </div>

      <article className={`rounded-xl border border-white/12 bg-slate-950/40 p-4 ${turnAnimationClass}`}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-slate-900/35 px-3 py-3">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {natalPillarIcons.map((pillar) => (
              <div key={pillar.key} className="rounded-md border border-white/10 bg-slate-950/45 px-2 py-2">
                <p className="text-center text-[10px] uppercase tracking-[0.14em] text-slate-300">
                  {pillarLabel(t, pillar.key)}
                </p>
                <div className="mt-1 flex items-center justify-center gap-1.5">
                  <Image
                    src={pillar.stemIcon}
                    alt={`${pillar.key}-stem`}
                    width={34}
                    height={34}
                    className="h-8 w-8 rounded bg-white/5 p-0.5 object-contain sm:h-9 sm:w-9"
                  />
                  <Image
                    src={pillar.branchIcon}
                    alt={`${pillar.key}-branch`}
                    width={34}
                    height={34}
                    className="h-8 w-8 rounded bg-white/5 p-0.5 object-contain sm:h-9 sm:w-9"
                  />
                </div>
              </div>
            ))}
          </div>

          {annualIcons ? (
            <div className="w-full rounded-md border border-sky-300/30 bg-sky-950/30 px-3 py-2 sm:w-auto">
              <p className="text-[10px] uppercase tracking-[0.16em] text-sky-200">{yearEnergyLabel}</p>
              <div className="mt-1 flex items-center gap-2">
                <Image
                  src={annualIcons.stem}
                  alt="annual-stem"
                  width={38}
                  height={38}
                  className="h-9 w-9 rounded bg-white/10 p-0.5 object-contain"
                />
                <Image
                  src={annualIcons.branch}
                  alt="annual-branch"
                  width={38}
                  height={38}
                  className="h-9 w-9 rounded bg-white/10 p-0.5 object-contain"
                />
              </div>
            </div>
          ) : null}
        </div>

        <div className="overflow-hidden rounded-xl border border-white/12 bg-slate-950/30">
          {paintingUrlOrData ? (
            <Image
              src={paintingUrlOrData}
              alt={t("story.paintingAlt")}
              width={1200}
              height={760}
              unoptimized
              className="h-auto w-full"
            />
          ) : null}
        </div>

        <div className="mt-4 rounded-xl border border-white/10 bg-slate-950/30 p-4 text-slate-200">
          {isMissingYearContent || isCurrentPageLoading ? (
            <p className="text-sm text-slate-300">{t("story.generating")}</p>
          ) : (
            <p className="whitespace-pre-wrap text-sm leading-7">{readingText}</p>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              void regenerateCurrentPage();
            }}
            disabled={Boolean(isCurrentPageLoading) || isTurning}
            className="rounded-lg border border-white/20 px-4 py-2 text-sm transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isCurrentPageLoading ? t("story.regenerating") : t("story.regenerate")}
          </button>
          <p className="text-xs text-slate-300">
            {t("story.page")} {index + 1}/{Math.max(totalPages, 1)}
            {index > 0 ? ` | ${pageMeta.yearHint}` : ""}
          </p>
        </div>
      </article>

      {error ? <p className="mt-3 text-sm text-rose-200">{error}</p> : null}

      <div className="mt-6 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => requestTurn("prev")}
          disabled={index === 0 || isTurning}
          className="rounded-lg border border-white/20 px-4 py-2 text-sm transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {t("story.previous")}
        </button>
        <button
          type="button"
          onClick={() => requestTurn("next")}
          disabled={index >= totalPages - 1 || isTurning}
          className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:bg-slate-600"
        >
          {t("story.next")}
        </button>
      </div>
    </section>
  );
}
