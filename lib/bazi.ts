export type YinYang = "yin" | "yang";
export type FiveElement = "metal" | "wood" | "water" | "fire" | "earth";
export type PillarKey = "year" | "month" | "day" | "hour";
export type PillarSlot = "stem" | "branch";

type StemKey = "jia" | "yi" | "bing" | "ding" | "wu" | "ji" | "geng" | "xin" | "ren" | "gui";
type BranchKey =
  | "zi"
  | "chou"
  | "yin"
  | "mao"
  | "chen"
  | "si"
  | "wu"
  | "wei"
  | "shen"
  | "you"
  | "xu"
  | "hai";

export type Stem = {
  key: StemKey;
  element: FiveElement;
  yinYang: YinYang;
};

export type Branch = {
  key: BranchKey;
  element: FiveElement;
  yinYang: YinYang;
};

export type Pillar = {
  stem: Stem;
  branch: Branch;
};

export type BaziChart = {
  year: Pillar;
  month: Pillar;
  day: Pillar;
  hour: Pillar;
};

export type BirthInput = {
  birthDate: string;
  birthTime: string;
  birthPlace: string;
};

export type ElementsGridItem = {
  id: string;
  pillar: PillarKey;
  slot: PillarSlot;
  element: FiveElement;
  yinYang: YinYang;
  iconPath: string;
};

const HEAVENLY_STEMS: Stem[] = [
  { key: "jia", element: "wood", yinYang: "yang" },
  { key: "yi", element: "wood", yinYang: "yin" },
  { key: "bing", element: "fire", yinYang: "yang" },
  { key: "ding", element: "fire", yinYang: "yin" },
  { key: "wu", element: "earth", yinYang: "yang" },
  { key: "ji", element: "earth", yinYang: "yin" },
  { key: "geng", element: "metal", yinYang: "yang" },
  { key: "xin", element: "metal", yinYang: "yin" },
  { key: "ren", element: "water", yinYang: "yang" },
  { key: "gui", element: "water", yinYang: "yin" },
];

const EARTHLY_BRANCHES: Branch[] = [
  { key: "zi", element: "water", yinYang: "yang" },
  { key: "chou", element: "earth", yinYang: "yin" },
  { key: "yin", element: "wood", yinYang: "yang" },
  { key: "mao", element: "wood", yinYang: "yin" },
  { key: "chen", element: "earth", yinYang: "yang" },
  { key: "si", element: "fire", yinYang: "yin" },
  { key: "wu", element: "fire", yinYang: "yang" },
  { key: "wei", element: "earth", yinYang: "yin" },
  { key: "shen", element: "metal", yinYang: "yang" },
  { key: "you", element: "metal", yinYang: "yin" },
  { key: "xu", element: "earth", yinYang: "yang" },
  { key: "hai", element: "water", yinYang: "yin" },
];

const PILLAR_ORDER: PillarKey[] = ["year", "month", "day", "hour"];

function mod(value: number, size: number): number {
  return ((value % size) + size) % size;
}

export function calculateYearPillar(year: number): Pillar {
  const yearStemIndex = mod(year - 4, 10);
  const yearBranchIndex = mod(year - 4, 12);

  return {
    stem: HEAVENLY_STEMS[yearStemIndex],
    branch: EARTHLY_BRANCHES[yearBranchIndex],
  };
}

function parseBirthDateTime(input: BirthInput): Date {
  const normalizedTime = input.birthTime.length >= 5 ? input.birthTime.slice(0, 5) : input.birthTime;
  const candidate = `${input.birthDate}T${normalizedTime}:00Z`;
  const parsed = new Date(candidate);

  if (Number.isNaN(parsed.getTime())) {
    return new Date();
  }

  return parsed;
}

function resolveElementIcon(element: FiveElement, yinYang: YinYang): string {
  return `/assets/elements/${element}_${yinYang}.png`;
}

export function calculateBaziChart(input: BirthInput): BaziChart {
  const datetime = parseBirthDateTime(input);
  const year = datetime.getUTCFullYear();
  const month = datetime.getUTCMonth() + 1;
  const hour = datetime.getUTCHours();
  const dayNumber = Math.floor(datetime.getTime() / 86_400_000);

  const yearStemIndex = mod(year - 4, 10);
  const yearPillar = calculateYearPillar(year);

  const monthStemIndex = mod(yearStemIndex * 2 + month, 10);
  const monthBranchIndex = mod(month + 1, 12);

  const dayStemIndex = mod(dayNumber + 6, 10);
  const dayBranchIndex = mod(dayNumber + 8, 12);

  const hourBranchIndex = mod(Math.floor((hour + 1) / 2), 12);
  const hourStemIndex = mod(dayStemIndex * 2 + hourBranchIndex, 10);

  return {
    year: yearPillar,
    month: {
      stem: HEAVENLY_STEMS[monthStemIndex],
      branch: EARTHLY_BRANCHES[monthBranchIndex],
    },
    day: {
      stem: HEAVENLY_STEMS[dayStemIndex],
      branch: EARTHLY_BRANCHES[dayBranchIndex],
    },
    hour: {
      stem: HEAVENLY_STEMS[hourStemIndex],
      branch: EARTHLY_BRANCHES[hourBranchIndex],
    },
  };
}

export function createElementsGrid(chart: BaziChart): ElementsGridItem[] {
  return PILLAR_ORDER.flatMap((pillarKey) => {
    const pillar = chart[pillarKey];
    const stemItem: ElementsGridItem = {
      id: `${pillarKey}-stem`,
      pillar: pillarKey,
      slot: "stem",
      element: pillar.stem.element,
      yinYang: pillar.stem.yinYang,
      iconPath: resolveElementIcon(pillar.stem.element, pillar.stem.yinYang),
    };
    const branchItem: ElementsGridItem = {
      id: `${pillarKey}-branch`,
      pillar: pillarKey,
      slot: "branch",
      element: pillar.branch.element,
      yinYang: pillar.branch.yinYang,
      iconPath: resolveElementIcon(pillar.branch.element, pillar.branch.yinYang),
    };

    return [stemItem, branchItem];
  });
}
