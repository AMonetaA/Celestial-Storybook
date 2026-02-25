import { NextResponse } from "next/server";
import { calculateBaziChart, createElementsGrid } from "@/lib/bazi";
import { generateYearPage, normalizeBirthInput } from "@/lib/story-generation";

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as unknown;
    const input = normalizeBirthInput(payload);
    const yearValue =
      payload && typeof payload === "object" ? (payload as { year?: unknown }).year : undefined;
    const year = typeof yearValue === "number" ? yearValue : Number(yearValue);

    if (!input || !Number.isFinite(year)) {
      return NextResponse.json(
        { error: "birthDate, birthTime, birthPlace, and year are required." },
        { status: 400 },
      );
    }

    const chart = await calculateBaziChart(input);
    const elementsGrid = createElementsGrid(chart);
    const page = await generateYearPage(input, elementsGrid, Math.trunc(year));

    return NextResponse.json(page);
  } catch {
    return NextResponse.json({ error: "Failed to generate year page." }, { status: 500 });
  }
}
