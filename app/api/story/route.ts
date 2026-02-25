import { NextResponse } from "next/server";
import { resolveBirthLocalTime } from "@/lib/bazi";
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

    const localBirth = await resolveBirthLocalTime(input);
    console.log(
      `[Bazi] input=${localBirth.inputDateTime}; resolved=${localBirth.localDateTime}; ` +
        `solarDeltaMinutes=${
          localBirth.solarDeltaMinutes === null ? "N/A" : localBirth.solarDeltaMinutes.toFixed(2)
        }; place=${input.birthPlace}; tz=${localBirth.timeZone ?? "N/A"}; lat=${
          localBirth.lat ?? "N/A"
        }; lon=${localBirth.lon ?? "N/A"}; usedGeoPoint=${localBirth.usedGeoPoint}`,
    );

    const story = await generateStoryStart(input);
    console.log(
      `[Bazi] pillars year=${story.chart.year.stem.key}-${story.chart.year.branch.key}; ` +
        `month=${story.chart.month.stem.key}-${story.chart.month.branch.key}; ` +
        `day=${story.chart.day.stem.key}-${story.chart.day.branch.key}; ` +
        `hour=${story.chart.hour.stem.key}-${story.chart.hour.branch.key}`,
    );
    return NextResponse.json(story);
  } catch {
    return NextResponse.json({ error: "Failed to generate story." }, { status: 500 });
  }
}
