"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import BackgroundLayer from "@/components/scene/BackgroundLayer";
import ParticleLayer from "@/components/scene/ParticleLayer";
import StoryBookReader from "@/components/story/StoryBookReader";
import LanguageToggle from "@/components/ui/LanguageToggle";
import {
  createTranslator,
  DEFAULT_LANG,
  normalizeLang,
  type Language,
  type StoryStartRequest,
} from "@/lib/story";

type LegacyBirthInput = {
  date?: string;
  time?: string;
  place?: string;
  birthDate?: string;
  birthTime?: string;
  birthPlace?: string;
};

function readBirthFromStorage(): StoryStartRequest | null {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.localStorage.getItem("storybook_birth");

  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as LegacyBirthInput;
    const birthDate = parsed.birthDate ?? parsed.date ?? "";
    const birthTime = parsed.birthTime ?? parsed.time ?? "";
    const birthPlace = parsed.birthPlace ?? parsed.place ?? "";

    if (birthDate && birthTime && birthPlace) {
      return {
        birthDate,
        birthTime,
        birthPlace,
      };
    }
  } catch {
    return null;
  }

  return null;
}

export default function StoryPage() {
  const [lang, setLang] = useState<Language>(() => {
    if (typeof window === "undefined") {
      return DEFAULT_LANG;
    }

    return normalizeLang(window.localStorage.getItem("lang"));
  });
  const [birth] = useState<StoryStartRequest | null>(() => readBirthFromStorage());
  const t = useMemo(() => createTranslator(lang), [lang]);
  const editBirthText = t("story.backToInput");
  const editBirthLabel = editBirthText === "story.backToInput" ? "Back to Input" : editBirthText;

  return (
    <main className="relative min-h-screen overflow-hidden px-6 py-12 text-white">
      <BackgroundLayer />
      <ParticleLayer />
      <LanguageToggle lang={lang} onChange={setLang} t={t} />

      <section className="relative z-10 mx-auto w-full max-w-5xl text-center">
        <h1 className="text-3xl font-semibold sm:text-4xl">{t("story.title")}</h1>
        <p className="mt-2 text-sm text-slate-200/90 sm:text-base">{t("story.subtitle")}</p>
      </section>

      {birth ? (
        <section className="relative z-10 mx-auto mt-6 w-full max-w-5xl rounded-xl border border-white/15 bg-slate-900/70 p-4 text-sm text-slate-100 backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-medium text-sky-100">{t("story.birthSummary")}</p>
            <Link
              href="/?openForm=1"
              className="rounded-lg border border-white/20 px-3 py-1.5 text-xs transition hover:bg-white/10"
            >
              {editBirthLabel}
            </Link>
          </div>
          <p className="mt-2 text-slate-200">
            {t("story.date")}: {birth.birthDate}
          </p>
          <p className="text-slate-200">
            {t("story.time")}: {birth.birthTime}
          </p>
          <p className="text-slate-200">
            {t("story.place")}: {birth.birthPlace}
          </p>
        </section>
      ) : (
        <section className="relative z-10 mx-auto mt-6 w-full max-w-5xl rounded-xl border border-white/15 bg-slate-900/70 p-4 text-sm text-rose-100 backdrop-blur">
          <p>{t("story.missingBirth")}</p>
          <Link
            href="/?openForm=1"
            className="mt-3 inline-block rounded-lg border border-white/20 px-3 py-1.5 text-xs text-slate-100 transition hover:bg-white/10"
          >
            {editBirthLabel}
          </Link>
        </section>
      )}

      {birth ? <StoryBookReader birth={birth} t={t} /> : null}
    </main>
  );
}
