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

type GeoPoint = {
  lat: number;
  lon: number;
  tz: string;
};

type ResolvedBirthDateTime = {
  localYear: number;
  localMonth: number;
  localDay: number;
  localHour: number;
  localMinute: number;
  localSecond: number;
  timeZone: string | null;
  solarDeltaMinutes: number | null;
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
const DAY_MILLISECONDS = 86_400_000;
const GANZHI_DAY_BASE_UTC_MS = Date.UTC(1984, 1, 2);
const geoCache = new Map<string, GeoPoint>();
const formatterCache = new Map<string, Intl.DateTimeFormat>();

const STEM_CHAR_TO_KEY: Record<string, StemKey> = {
  甲: "jia",
  乙: "yi",
  丙: "bing",
  丁: "ding",
  戊: "wu",
  己: "ji",
  庚: "geng",
  辛: "xin",
  壬: "ren",
  癸: "gui",
};

const BRANCH_CHAR_TO_KEY: Record<string, BranchKey> = {
  子: "zi",
  丑: "chou",
  寅: "yin",
  卯: "mao",
  辰: "chen",
  巳: "si",
  午: "wu",
  未: "wei",
  申: "shen",
  酉: "you",
  戌: "xu",
  亥: "hai",
};

function mod(value: number, size: number): number {
  return ((value % size) + size) % size;
}

function normalizePlaceKey(place: string): string {
  return place.trim().toLowerCase();
}

function buildPlaceCandidates(place: string): string[] {
  const raw = place.trim();

  if (!raw) {
    return [];
  }

  const candidates: string[] = [];
  const push = (value: string) => {
    const normalized = value.trim();

    if (!normalized) {
      return;
    }

    if (!candidates.includes(normalized)) {
      candidates.push(normalized);
    }
  };

  push(raw);

  const commaParts = raw
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  for (const part of commaParts) {
    push(part);
  }

  if (commaParts.length >= 2) {
    push(`${commaParts[0]} ${commaParts[commaParts.length - 1]}`);
  }

  return candidates;
}

function normalizeTime(time: string): string {
  if (/^\d{2}:\d{2}$/.test(time)) {
    return `${time}:00`;
  }

  if (/^\d{2}:\d{2}:\d{2}$/.test(time)) {
    return time;
  }

  throw new Error(`Invalid time format: ${time}`);
}

function parseBirthParts(input: BirthInput): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.birthDate);

  if (!dateMatch) {
    throw new Error(`Invalid date format: ${input.birthDate}`);
  }

  const normalizedTime = normalizeTime(input.birthTime);
  const timeMatch = /^(\d{2}):(\d{2}):(\d{2})$/.exec(normalizedTime);

  if (!timeMatch) {
    throw new Error(`Invalid time format: ${input.birthTime}`);
  }

  return {
    year: Number(dateMatch[1]),
    month: Number(dateMatch[2]),
    day: Number(dateMatch[3]),
    hour: Number(timeMatch[1]),
    minute: Number(timeMatch[2]),
    second: Number(timeMatch[3]),
  };
}

function shiftLocalPartsByMinutes(
  parts: { year: number; month: number; day: number; hour: number; minute: number; second: number },
  deltaMinutes: number,
): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  const shifted = new Date(
    Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) +
      Math.round(deltaMinutes * 60_000),
  );

  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
  };
}

function getFormatter(timeZone: string): Intl.DateTimeFormat {
  const cached = formatterCache.get(timeZone);

  if (cached) {
    return cached;
  }

  const created = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  formatterCache.set(timeZone, created);
  return created;
}

function partsFromDateInZone(date: Date, timeZone: string): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  const parts = getFormatter(timeZone).formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes) => {
    const found = parts.find((part) => part.type === type)?.value;
    return Number(found ?? "0");
  };

  return {
    year: pick("year"),
    month: pick("month"),
    day: pick("day"),
    hour: pick("hour"),
    minute: pick("minute"),
    second: pick("second"),
  };
}

function getTimeZoneOffsetMs(utcDate: Date, timeZone: string): number {
  const local = partsFromDateInZone(utcDate, timeZone);
  const asUtc = Date.UTC(
    local.year,
    local.month - 1,
    local.day,
    local.hour,
    local.minute,
    local.second,
  );

  return asUtc - utcDate.getTime();
}

function zonedDateTimeToUtcDate(args: {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  timeZone: string;
}): Date {
  let utcMillis = Date.UTC(args.year, args.month - 1, args.day, args.hour, args.minute, args.second);

  for (let index = 0; index < 4; index += 1) {
    const offset = getTimeZoneOffsetMs(new Date(utcMillis), args.timeZone);
    const next = Date.UTC(args.year, args.month - 1, args.day, args.hour, args.minute, args.second) - offset;

    if (next === utcMillis) {
      break;
    }

    utcMillis = next;
  }

  return new Date(utcMillis);
}

async function resolveGeoPoint(place: string): Promise<GeoPoint | null> {
  const key = normalizePlaceKey(place);

  if (!key) {
    return null;
  }

  const cached = geoCache.get(key);

  if (cached) {
    return cached;
  }

  const candidates = buildPlaceCandidates(place);

  for (const candidate of candidates) {
    const params = new URLSearchParams({
      name: candidate,
      count: "1",
      format: "json",
    });
    const endpoint = `https://geocoding-api.open-meteo.com/v1/search?${params.toString()}`;

    const response = await fetch(endpoint, {
      cache: "force-cache",
      headers: {
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      continue;
    }

    const payload = (await response.json()) as {
      results?: Array<{
        latitude?: number;
        longitude?: number;
        timezone?: string;
      }>;
    };
    const first = payload.results?.[0];

    if (!first) {
      continue;
    }

    const lat = Number(first.latitude);
    const lon = Number(first.longitude);
    const tz = String(first.timezone ?? "").trim();

    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !tz) {
      continue;
    }

    const point: GeoPoint = { lat, lon, tz };
    geoCache.set(key, point);
    return point;
  }

  return null;
}

export function calculateYearPillar(year: number): Pillar {
  const yearStemIndex = mod(year - 4, 10);
  const yearBranchIndex = mod(year - 4, 12);

  return {
    stem: HEAVENLY_STEMS[yearStemIndex],
    branch: EARTHLY_BRANCHES[yearBranchIndex],
  };
}

function isBeforeLiChun(month: number, day: number): boolean {
  return month < 2 || (month === 2 && day < 4);
}

function getGanzhiYear(year: number, month: number, day: number): number {
  return isBeforeLiChun(month, day) ? year - 1 : year;
}

function getSolarMonthIndex(month: number, day: number): number {
  const md = month * 100 + day;

  if (md >= 204 && md < 306) return 1;
  if (md >= 306 && md < 405) return 2;
  if (md >= 405 && md < 506) return 3;
  if (md >= 506 && md < 606) return 4;
  if (md >= 606 && md < 707) return 5;
  if (md >= 707 && md < 808) return 6;
  if (md >= 808 && md < 908) return 7;
  if (md >= 908 && md < 1008) return 8;
  if (md >= 1008 && md < 1107) return 9;
  if (md >= 1107 && md < 1207) return 10;
  if (md >= 1207 || md < 106) return 11;
  return 12;
}

function calculateMonthPillar(ganzhiYear: number, month: number, day: number): Pillar {
  const monthIndex = getSolarMonthIndex(month, day);
  const yearStemIndex = mod(ganzhiYear - 4, 10);
  const monthStartStemIndex = mod((yearStemIndex % 5) * 2 + 2, 10);
  const monthStemIndex = mod(monthStartStemIndex + monthIndex - 1, 10);
  const monthBranchIndex = mod(2 + monthIndex - 1, 12);

  return {
    stem: HEAVENLY_STEMS[monthStemIndex],
    branch: EARTHLY_BRANCHES[monthBranchIndex],
  };
}

function calculateDayPillar(year: number, month: number, day: number): {
  pillar: Pillar;
  stemIndex: number;
} {
  const dayUtcMs = Date.UTC(year, month - 1, day);
  const dayOffset = Math.floor((dayUtcMs - GANZHI_DAY_BASE_UTC_MS) / DAY_MILLISECONDS);
  const dayStemIndex = mod(dayOffset, 10);
  const dayBranchIndex = mod(dayOffset, 12);

  return {
    pillar: {
      stem: HEAVENLY_STEMS[dayStemIndex],
      branch: EARTHLY_BRANCHES[dayBranchIndex],
    },
    stemIndex: dayStemIndex,
  };
}

function calculateHourPillar(dayStemIndex: number, hour: number): Pillar {
  const hourBranchIndex = mod(Math.floor((hour + 1) / 2), 12);
  const ziHourStemIndex = mod((dayStemIndex % 5) * 2, 10);
  const hourStemIndex = mod(ziHourStemIndex + hourBranchIndex, 10);

  return {
    stem: HEAVENLY_STEMS[hourStemIndex],
    branch: EARTHLY_BRANCHES[hourBranchIndex],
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

async function resolveBirthDateTime(input: BirthInput): Promise<ResolvedBirthDateTime> {
  try {
    const parsed = parseBirthParts(input);
    const geoPoint = await resolveGeoPoint(input.birthPlace);

    if (!geoPoint) {
      return {
        localYear: parsed.year,
        localMonth: parsed.month,
        localDay: parsed.day,
        localHour: parsed.hour,
        localMinute: parsed.minute,
        localSecond: parsed.second,
        timeZone: null,
        solarDeltaMinutes: null,
      };
    }

    const utcDate = zonedDateTimeToUtcDate({
      year: parsed.year,
      month: parsed.month,
      day: parsed.day,
      hour: parsed.hour,
      minute: parsed.minute,
      second: parsed.second,
      timeZone: geoPoint.tz,
    });
    const local = partsFromDateInZone(utcDate, geoPoint.tz);
    const offsetMinutes = getTimeZoneOffsetMs(utcDate, geoPoint.tz) / 60_000;
    const standardMeridianDeg = (offsetMinutes / 60) * 15;
    const solarDeltaMinutes = (geoPoint.lon - standardMeridianDeg) * 4;
    const solarLocal = shiftLocalPartsByMinutes(local, solarDeltaMinutes);

    return {
      localYear: solarLocal.year,
      localMonth: solarLocal.month,
      localDay: solarLocal.day,
      localHour: solarLocal.hour,
      localMinute: solarLocal.minute,
      localSecond: solarLocal.second,
      timeZone: geoPoint.tz,
      solarDeltaMinutes,
    };
  } catch {
    const fallback = parseBirthDateTime(input);

    return {
      localYear: fallback.getUTCFullYear(),
      localMonth: fallback.getUTCMonth() + 1,
      localDay: fallback.getUTCDate(),
      localHour: fallback.getUTCHours(),
      localMinute: fallback.getUTCMinutes(),
      localSecond: fallback.getUTCSeconds(),
      timeZone: null,
      solarDeltaMinutes: null,
    };
  }
}

function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

export async function resolveBirthLocalTime(input: BirthInput): Promise<{
  inputDateTime: string;
  localDateTime: string;
  timeZone: string | null;
  lat: number | null;
  lon: number | null;
  solarDeltaMinutes: number | null;
  usedGeoPoint: boolean;
}> {
  const parsed = parseBirthParts(input);
  const resolved = await resolveBirthDateTime(input);
  const point = await resolveGeoPoint(input.birthPlace);
  const inputDateTime = `${String(parsed.year).padStart(4, "0")}-${twoDigits(parsed.month)}-${twoDigits(
    parsed.day,
  )} ${twoDigits(parsed.hour)}:${twoDigits(parsed.minute)}:${twoDigits(parsed.second)}`;
  const localDateTime = `${String(resolved.localYear).padStart(4, "0")}-${twoDigits(
    resolved.localMonth,
  )}-${twoDigits(resolved.localDay)} ${twoDigits(resolved.localHour)}:${twoDigits(
    resolved.localMinute,
  )}:${twoDigits(resolved.localSecond)}`;

  return {
    inputDateTime,
    localDateTime,
    timeZone: resolved.timeZone,
    lat: point?.lat ?? null,
    lon: point?.lon ?? null,
    solarDeltaMinutes: resolved.solarDeltaMinutes,
    usedGeoPoint: Boolean(point),
  };
}

function resolveElementIcon(element: FiveElement, yinYang: YinYang): string {
  return `/assets/elements/${element}_${yinYang}.png`;
}

function findStemByKey(key: StemKey): Stem {
  return HEAVENLY_STEMS.find((item) => item.key === key) ?? HEAVENLY_STEMS[0];
}

function findBranchByKey(key: BranchKey): Branch {
  return EARTHLY_BRANCHES.find((item) => item.key === key) ?? EARTHLY_BRANCHES[0];
}

function pillarFromGanzhi(ganzhi: string): Pillar | null {
  const chars = [...ganzhi.trim()];

  if (chars.length < 2) {
    return null;
  }

  const stemKey = STEM_CHAR_TO_KEY[chars[0]];
  const branchKey = BRANCH_CHAR_TO_KEY[chars[1]];

  if (!stemKey || !branchKey) {
    return null;
  }

  return {
    stem: findStemByKey(stemKey),
    branch: findBranchByKey(branchKey),
  };
}

async function calculateBaziChartWithLunarLib(
  localDateTime: ResolvedBirthDateTime,
): Promise<BaziChart | null> {
  try {
    const module = await import("lunar-javascript");
    const solar = module.Solar.fromYmdHms(
      localDateTime.localYear,
      localDateTime.localMonth,
      localDateTime.localDay,
      localDateTime.localHour,
      localDateTime.localMinute,
      localDateTime.localSecond,
    );
    const eightChar = solar.getLunar().getEightChar();
    const year = pillarFromGanzhi(eightChar.getYear());
    const month = pillarFromGanzhi(eightChar.getMonth());
    const day = pillarFromGanzhi(eightChar.getDay());
    const hour = pillarFromGanzhi(eightChar.getTime());

    if (!year || !month || !day || !hour) {
      return null;
    }

    return {
      year,
      month,
      day,
      hour,
    };
  } catch {
    return null;
  }
}

function adjustDayPillarForLateZi(day: Pillar, localHour: number): Pillar {
  if (localHour !== 23) {
    return day;
  }

  const stemIndex = HEAVENLY_STEMS.findIndex((item) => item.key === day.stem.key);
  const branchIndex = EARTHLY_BRANCHES.findIndex((item) => item.key === day.branch.key);

  if (stemIndex < 0 || branchIndex < 0) {
    return day;
  }

  return {
    stem: HEAVENLY_STEMS[mod(stemIndex + 1, 10)],
    branch: EARTHLY_BRANCHES[mod(branchIndex + 1, 12)],
  };
}

export async function calculateBaziChart(input: BirthInput): Promise<BaziChart> {
  const localDateTime = await resolveBirthDateTime(input);
  const preciseChart = await calculateBaziChartWithLunarLib(localDateTime);

  if (preciseChart) {
    return {
      ...preciseChart,
      day: adjustDayPillarForLateZi(preciseChart.day, localDateTime.localHour),
    };
  }

  const year = localDateTime.localYear;
  const month = localDateTime.localMonth;
  const day = localDateTime.localDay;
  const hour = localDateTime.localHour;

  const ganzhiYear = getGanzhiYear(year, month, day);
  const yearPillar = calculateYearPillar(ganzhiYear);
  const monthPillar = calculateMonthPillar(ganzhiYear, month, day);
  const dayPillar = calculateDayPillar(year, month, day);
  const hourPillar = calculateHourPillar(dayPillar.stemIndex, hour);

  return {
    year: yearPillar,
    month: monthPillar,
    day: adjustDayPillarForLateZi(dayPillar.pillar, localDateTime.localHour),
    hour: hourPillar,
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
