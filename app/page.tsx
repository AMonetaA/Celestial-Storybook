"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import BackgroundLayer from "@/components/scene/BackgroundLayer";
import HeroBook from "@/components/scene/HeroBook";
import ParticleLayer from "@/components/scene/ParticleLayer";
import LanguageToggle from "@/components/ui/LanguageToggle";
import Modal from "@/components/ui/Modal";
import { createTranslator, DEFAULT_LANG, type Language, normalizeLang } from "@/lib/story";

export default function Home() {
  const router = useRouter();
  const [openedFromQuery] = useState(() => {
    if (typeof window === "undefined") {
      return false;
    }

    return new URLSearchParams(window.location.search).get("openForm") === "1";
  });
  const [lang, setLang] = useState<Language>(() => {
    if (typeof window === "undefined") {
      return DEFAULT_LANG;
    }

    return normalizeLang(window.localStorage.getItem("lang"));
  });
  const [isModalOpen, setIsModalOpen] = useState(openedFromQuery);

  const t = useMemo(() => createTranslator(lang), [lang]);

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-6 text-white">
      <BackgroundLayer />
      <ParticleLayer />
      <LanguageToggle lang={lang} onChange={setLang} t={t} />

      <section className="relative z-10 mx-auto flex w-full max-w-2xl flex-col items-center text-center">
        <h1 className="text-4xl font-semibold tracking-wide text-slate-100 sm:text-5xl">
          {t("landing.title")}
        </h1>
        <p className="mt-3 max-w-lg text-sm text-slate-200/90 sm:text-base">
          {t("landing.subtitle")}
        </p>

        <div className="mt-9">
          <HeroBook onOpen={() => setIsModalOpen(true)} t={t} />
        </div>
      </section>

      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);

          if (openedFromQuery) {
            router.replace("/", { scroll: false });
          }
        }}
        t={t}
      />
    </main>
  );
}
