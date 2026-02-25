"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import BirthplaceAutocomplete from "@/components/ui/BirthplaceAutocomplete";

type ModalProps = {
  isOpen: boolean;
  onClose: () => void;
  t: (key: string) => string;
};

type CachedBirth = {
  birthDate: string;
  birthTime: string;
  birthPlace: string;
};

function readCachedBirth(): CachedBirth {
  if (typeof window === "undefined") {
    return {
      birthDate: "",
      birthTime: "",
      birthPlace: "",
    };
  }

  const raw = window.localStorage.getItem("storybook_birth");

  if (!raw) {
    return {
      birthDate: "",
      birthTime: "",
      birthPlace: "",
    };
  }

  try {
    const parsed = JSON.parse(raw) as {
      birthDate?: string;
      birthTime?: string;
      birthPlace?: string;
    };

    return {
      birthDate: parsed.birthDate ?? "",
      birthTime: parsed.birthTime ?? "",
      birthPlace: parsed.birthPlace ?? "",
    };
  } catch {
    return {
      birthDate: "",
      birthTime: "",
      birthPlace: "",
    };
  }
}

export default function Modal({ isOpen, onClose, t }: ModalProps) {
  const router = useRouter();
  const [birthDate, setBirthDate] = useState(() => readCachedBirth().birthDate);
  const [birthTime, setBirthTime] = useState(() => readCachedBirth().birthTime);
  const [birthPlace, setBirthPlace] = useState(() => readCachedBirth().birthPlace);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const canContinue = Boolean(birthDate && birthTime && birthPlace.trim());

  const handleContinue = () => {
    if (!canContinue) {
      return;
    }

    localStorage.setItem(
        "storybook_birth",
        JSON.stringify({
          birthDate,
          birthTime,
          birthPlace: birthPlace.trim(),
        }),
      );

    router.push("/story");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-white/15 bg-slate-900/95 p-6 text-slate-100 shadow-2xl backdrop-blur"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">{t("landing.modalTitle")}</h2>
            <p className="mt-1 text-sm text-slate-300">{t("landing.modalDescription")}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-white/20 px-2 py-1 text-xs text-slate-200 hover:bg-white/10"
          >
            {t("common.close")}
          </button>
        </div>

        <div className="space-y-4">
          <label className="block text-sm">
            <span className="mb-1 block text-slate-200">{t("landing.birthDate")}</span>
            <input
              type="date"
              value={birthDate}
              onChange={(event) => setBirthDate(event.target.value)}
              className="w-full rounded-md border border-white/20 bg-slate-800/80 px-3 py-2 text-slate-100 outline-none ring-sky-300/70 transition focus:ring-2"
              required
            />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block text-slate-200">{t("landing.birthTime")}</span>
            <input
              type="time"
              value={birthTime}
              onChange={(event) => setBirthTime(event.target.value)}
              className="w-full rounded-md border border-white/20 bg-slate-800/80 px-3 py-2 text-slate-100 outline-none ring-sky-300/70 transition focus:ring-2"
              required
            />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block text-slate-200">{t("landing.birthPlace")}</span>
            <BirthplaceAutocomplete
              value={birthPlace}
              onChange={setBirthPlace}
              placeholder={t("landing.birthPlacePlaceholder")}
              noResultsText={t("landing.birthPlaceNoResults")}
            />
          </label>
        </div>

        <button
          type="button"
          onClick={handleContinue}
          disabled={!canContinue}
          className="mt-6 w-full rounded-lg bg-sky-500 px-4 py-2.5 font-medium text-white transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:bg-slate-600"
        >
          {t("common.continue")}
        </button>
      </div>
    </div>
  );
}

