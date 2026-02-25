import { NextResponse } from "next/server";
import { generateStoryStart, normalizeBirthInput } from "@/lib/story-generation";

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as unknown;
    const input = normalizeBirthInput(payload);

    if (!input) {
      return NextResponse.json(
        { error: "birthDate, birthTime, and birthPlace are required." },
        { status: 400 },
      );
    }

    const story = await generateStoryStart(input);
    return NextResponse.json(story);
  } catch {
    return NextResponse.json({ error: "Failed to generate story." }, { status: 500 });
  }
}
