"use client";

import type { Language } from "@/lib/story";

type LanguageToggleProps = {
  lang: Language;
  onChange: (lang: Language) => void;
  t: (key: string) => string;
};

export default function LanguageToggle({ lang, onChange, t }: LanguageToggleProps) {
  const setLang = (nextLang: Language) => {
    onChange(nextLang);
    localStorage.setItem("lang", nextLang);
  };

  return (
    <div className="fixed right-4 top-4 z-40 rounded-full border border-white/20 bg-slate-900/70 p-1 text-sm text-white backdrop-blur">
      <div role="group" aria-label={t("language.switchAria")} className="flex gap-1">
        <button
          type="button"
          onClick={() => setLang("en")}
          className={`rounded-full px-3 py-1.5 transition ${
            lang === "en" ? "bg-sky-500 text-white" : "text-slate-200 hover:bg-white/15"
          }`}
        >
          {t("language.shortEn")}
        </button>
        <button
          type="button"
          onClick={() => setLang("zh")}
          className={`rounded-full px-3 py-1.5 transition ${
            lang === "zh" ? "bg-sky-500 text-white" : "text-slate-200 hover:bg-white/15"
          }`}
        >
          {t("language.shortZh")}
        </button>
      </div>
    </div>
  );
}

