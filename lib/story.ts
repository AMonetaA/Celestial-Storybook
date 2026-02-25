import en from "@/i18n/en.json";
import zh from "@/i18n/zh.json";
import storyDemo from "@/data/story.demo.json";
import type { BaziChart, BirthInput, ElementsGridItem } from "@/lib/bazi";

export type Language = "en" | "zh";

type Dictionary = Record<string, unknown>;

const dictionaries: Record<Language, Dictionary> = {
  en,
  zh,
};

export type StoryYear = {
  year: string;
  title: string;
  paragraphs: string[];
  advice: string[];
};

export type DemoStory = {
  intro: string;
  years: StoryYear[];
};

export type StoryPageContent = {
  paintingUrlOrData: string;
  readingText: string;
};

export type StoryYearPage = {
  year: number;
  paintingUrlOrData?: string;
  readingText?: string;
};

export type StoryStartResponse = {
  chart: BaziChart;
  elementsGrid: ElementsGridItem[];
  life: StoryPageContent;
  years: StoryYearPage[];
};

export type StoryYearResponse = StoryPageContent & {
  year: number;
};

export type StoryStartRequest = BirthInput;

export type StoryYearRequest = BirthInput & {
  year: number;
};

export const DEFAULT_LANG: Language = "en";

export function normalizeLang(value: string | null | undefined): Language {
  return value === "zh" ? "zh" : "en";
}

function getByPath(source: Dictionary, path: string): string | undefined {
  const resolved = path.split(".").reduce<unknown>((acc, part) => {
    if (acc && typeof acc === "object") {
      return (acc as Dictionary)[part];
    }

    return undefined;
  }, source);

  return typeof resolved === "string" ? resolved : undefined;
}

export function t(lang: Language, key: string): string {
  const value = getByPath(dictionaries[lang], key);

  if (value) {
    return value;
  }

  const fallback = getByPath(dictionaries.en, key);
  return fallback ?? key;
}

export function createTranslator(lang: Language) {
  return (key: string) => t(lang, key);
}

export function getDemoStory(): DemoStory {
  return storyDemo as DemoStory;
}
