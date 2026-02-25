import { BirthInput, calculateBaziChart, createElementsGrid, type ElementsGridItem } from "@/lib/bazi";
import { generatePainting, generateReadingText } from "@/lib/gemini";
import type { StoryPageContent, StoryStartResponse, StoryYearPage, StoryYearResponse } from "@/lib/story";

const FUTURE_YEAR_BUFFER = 50;
const PREFILL_YEAR_PAGES = 4;

function countElements(items: ElementsGridItem[]): Record<string, number> {
  return items.reduce<Record<string, number>>((acc, item) => {
    acc[item.element] = (acc[item.element] ?? 0) + 1;
    return acc;
  }, {});
}

function topElementsSummary(items: ElementsGridItem[]): string {
  const counters = Object.entries(countElements(items)).sort((a, b) => b[1] - a[1]);

  if (counters.length === 0) {
    return "balanced";
  }

  if (counters.length === 1) {
    return counters[0][0];
  }

  return `${counters[0][0]} and ${counters[1][0]}`;
}

function parseBirthYear(input: BirthInput): number {
  const year = Number(input.birthDate.slice(0, 4));

  if (Number.isFinite(year) && year >= 1900 && year <= 2200) {
    return year;
  }

  return new Date().getUTCFullYear();
}

function getYearList(input: BirthInput): number[] {
  const current = new Date().getUTCFullYear();
  const birthYear = parseBirthYear(input);
  const start = Math.min(birthYear, current + FUTURE_YEAR_BUFFER);
  const end = current + FUTURE_YEAR_BUFFER;

  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

function pickPrefillYears(years: number[], input: BirthInput): number[] {
  if (years.length <= PREFILL_YEAR_PAGES) {
    return years;
  }

  const current = new Date().getUTCFullYear();
  const birthYear = parseBirthYear(input);
  const preferredYears = [birthYear, current, current + 1, current - 1];
  const selected: number[] = [];

  for (const year of preferredYears) {
    if (years.includes(year) && !selected.includes(year)) {
      selected.push(year);
    }

    if (selected.length >= PREFILL_YEAR_PAGES) {
      return selected;
    }
  }

  for (const year of years) {
    if (!selected.includes(year)) {
      selected.push(year);
    }

    if (selected.length >= PREFILL_YEAR_PAGES) {
      break;
    }
  }

  return selected;
}

function getSafeDateForYear(sourceDate: string, year: number): string {
  const [, rawMonth, rawDay] = sourceDate.split("-").map((part) => Number(part));
  const month = Number.isFinite(rawMonth) ? Math.min(Math.max(rawMonth, 1), 12) : 1;
  const fallbackDay = Number.isFinite(rawDay) ? Math.max(rawDay, 1) : 1;
  const maxDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const day = Math.min(fallbackDay, maxDay);

  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function buildYearAdjustedInput(input: BirthInput, year: number): BirthInput {
  return {
    ...input,
    birthDate: getSafeDateForYear(input.birthDate, year),
  };
}

function buildMonetPrompt(args: {
  title: string;
  input: BirthInput;
  natalTheme: string;
  annualTheme?: string;
  year?: number;
}): string {
  const yearContext = args.year ? `The scene represents the emotional climate of year ${args.year}.` : "";
  const annualLine = args.annualTheme ? `Annual energy this page: ${args.annualTheme}.` : "";

  return [
    "Generate one image only.",
    "Monet-style impressionist oil painting, self-reflection theme.",
    "Painterly brush strokes, rich layered texture, luminous atmosphere, no text, no watermark.",
    "A solitary human figure near water with visible reflection, cinematic framing, emotionally grounded.",
    "Color rhythm should feel nuanced and different from previous years while keeping a coherent visual identity.",
    `Birthplace inspiration: ${args.input.birthPlace}.`,
    `Core personal energy: ${args.natalTheme}.`,
    annualLine,
    yearContext,
    `Scene title inspiration: ${args.title}.`,
  ]
    .filter(Boolean)
    .join("\n");
}

function buildLifeFallback(input: BirthInput, elementsGrid: ElementsGridItem[]): string {
  return [
    `You are rooted in ${topElementsSummary(elementsGrid)} energy, with a life rhythm that blends planning and intuition. The strongest pattern in your chart suggests that you do best when your goals are steady and your calendar has room for recovery.`,
    `This reading starts from your birth in ${input.birthPlace} and points toward practical growth: choose work that compounds, invest in repeatable habits, and avoid overloading your attention with too many parallel commitments.`,
    "In relationships, pace and clarity matter more than intensity. Honest communication, clear boundaries, and dependable follow-through become your long-term advantage.",
    "Financially, you benefit from consistency over risk. A monthly review rhythm and simple allocation rules will outperform emotional decision making.",
    "Your best years emerge when ambition and restoration move together: focused output, quiet reflection, and periodic resets.",
  ].join(" ");
}

function buildYearFallback(
  year: number,
  natalElements: ElementsGridItem[],
  annualElements: ElementsGridItem[],
): string {
  return [
    `${year} carries a ${topElementsSummary(annualElements)} annual tone layered on your natal ${topElementsSummary(natalElements)} pattern. This combination favors deliberate progress rather than dramatic short-term swings.`,
    "Career: focus on one high-leverage direction and build depth. If opportunities multiply, prioritize the one that compounds skills and reputation over time.",
    "Money: keep structures simple and transparent. Strengthen emergency reserves, avoid impulse commitments, and review recurring costs before expanding spending.",
    "Relationships: consistency and trust outperform grand gestures. Listen carefully, set expectations early, and avoid reactive communication when pressure rises.",
    "Health and energy: protect sleep, digestion, and recovery windows. A calm weekly rhythm and regular reflection will keep performance stable through changing seasons.",
    "Action plan: define quarterly milestones, review monthly, and adjust tactically instead of abandoning the long game.",
  ].join(" ");
}

export function normalizeBirthInput(payload: unknown): BirthInput | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const input = payload as Partial<BirthInput>;
  const birthDate = typeof input.birthDate === "string" ? input.birthDate.trim() : "";
  const birthTime = typeof input.birthTime === "string" ? input.birthTime.trim() : "";
  const birthPlace = typeof input.birthPlace === "string" ? input.birthPlace.trim() : "";

  if (!birthDate || !birthTime || !birthPlace) {
    return null;
  }

  return {
    birthDate,
    birthTime,
    birthPlace,
  };
}

export async function generateLifePage(
  input: BirthInput,
  elementsGrid: ElementsGridItem[],
): Promise<StoryPageContent> {
  const natalTheme = topElementsSummary(elementsGrid);
  const prompt = [
    "Write a concise life overview reading in English (180-260 words).",
    "Tone: cinematic, warm, insightful, practical.",
    "Do not include GanZhi terms, heavenly stems, earthly branches, or technical astrology jargon.",
    "Cover these dimensions: life direction, work strategy, relationship rhythm, health-energy pacing, and practical action guidelines.",
    `Birth date: ${input.birthDate}, time: ${input.birthTime}, place: ${input.birthPlace}.`,
    `Element emphasis: ${natalTheme}.`,
  ].join("\n");

  const readingText = await generateReadingText(prompt, buildLifeFallback(input, elementsGrid));
  const painting = await generatePainting(
    `${input.birthDate}-${input.birthTime}-${input.birthPlace}-life`,
    "Self Reflection",
    buildMonetPrompt({
      title: "Self Reflection",
      input,
      natalTheme,
    }),
  );

  return {
    paintingUrlOrData: painting.paintingUrlOrData,
    readingText,
  };
}

export async function generateYearPage(
  input: BirthInput,
  elementsGrid: ElementsGridItem[],
  year: number,
): Promise<StoryYearResponse> {
  const yearAdjustedInput = buildYearAdjustedInput(input, year);
  const yearChart = await calculateBaziChart(yearAdjustedInput);
  const annualElementsGrid = createElementsGrid(yearChart);
  const natalTheme = topElementsSummary(elementsGrid);
  const annualTheme = topElementsSummary(annualElementsGrid);
  const prompt = [
    `Write an annual fortune reading for ${year} in English (200-320 words).`,
    "Keep it grounded, specific, and encouraging, with practical details.",
    "Do not include GanZhi terms or technical chart labels.",
    "Use short sections in prose for: Career, Money, Relationships, Health/Energy, and a concrete Action Plan.",
    "Avoid deterministic claims. Use actionable guidance and realistic trade-offs.",
    `Birth date: ${input.birthDate}, time: ${input.birthTime}, place: ${input.birthPlace}.`,
    `Natal element emphasis: ${natalTheme}.`,
    `Annual element emphasis for ${year}: ${annualTheme}.`,
  ].join("\n");

  const readingText = await generateReadingText(
    prompt,
    buildYearFallback(year, elementsGrid, annualElementsGrid),
  );
  const painting = await generatePainting(
    `${input.birthDate}-${input.birthTime}-${input.birthPlace}-${year}`,
    `${year} Reflection`,
    buildMonetPrompt({
      title: `${year} Reflection`,
      input,
      natalTheme,
      annualTheme,
      year,
    }),
  );

  return {
    year,
    paintingUrlOrData: painting.paintingUrlOrData,
    readingText,
  };
}

export async function generateStoryStart(input: BirthInput): Promise<StoryStartResponse> {
  const chart = await calculateBaziChart(input);
  const elementsGrid = createElementsGrid(chart);
  const life = await generateLifePage(input, elementsGrid);
  const years = getYearList(input);
  const prefillYears = pickPrefillYears(years, input);

  const prefills = await Promise.all(
    prefillYears.map((year) => generateYearPage(input, elementsGrid, year)),
  );
  const prefilledMap = new Map<number, StoryYearResponse>(prefills.map((item) => [item.year, item]));

  const storyYears: StoryYearPage[] = years.map((year) => {
    const prefilled = prefilledMap.get(year);

    if (!prefilled) {
      return { year };
    }

    return prefilled;
  });

  return {
    chart,
    elementsGrid,
    life,
    years: storyYears,
  };
}
