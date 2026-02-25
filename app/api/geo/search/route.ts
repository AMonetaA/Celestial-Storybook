import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type GeoSearchResult = {
  label: string;
  lat: number;
  lon: number;
  tz: string;
};

type OpenMeteoResult = {
  name?: string;
  latitude?: number;
  longitude?: number;
  timezone?: string;
  country?: string;
  admin1?: string;
  admin2?: string;
};

type OpenMeteoResponse = {
  results?: OpenMeteoResult[];
};

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

function hasChinese(value: string): boolean {
  return /[\u3400-\u9FFF]/u.test(value);
}

function buildLabel(item: OpenMeteoResult): string {
  const parts = [item.name, item.admin2, item.admin1, item.country]
    .map((part) => String(part ?? "").trim())
    .filter(Boolean);
  const deduped: string[] = [];

  for (const part of parts) {
    if (!deduped.includes(part)) {
      deduped.push(part);
    }
  }

  return deduped.join(", ");
}

function score(item: OpenMeteoResult, query: string): number {
  const name = normalize(String(item.name ?? ""));
  const admin1 = normalize(String(item.admin1 ?? ""));
  const admin2 = normalize(String(item.admin2 ?? ""));
  const country = normalize(String(item.country ?? ""));

  if (name === query) return 0;
  if (name.startsWith(query)) return 1;
  if (name.includes(query)) return 2;

  if (admin1 === query || admin2 === query || country === query) return 3;
  if (admin1.startsWith(query) || admin2.startsWith(query) || country.startsWith(query)) return 4;
  if (admin1.includes(query) || admin2.includes(query) || country.includes(query)) return 5;

  return 9_999;
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const rawQuery = (url.searchParams.get("q") ?? "").trim();
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 10), 1), 20);

    if (!rawQuery) {
      return NextResponse.json({ ok: true, results: [] as GeoSearchResult[] });
    }

    const language = hasChinese(rawQuery) ? "zh" : "en";
    const params = new URLSearchParams({
      name: rawQuery,
      count: String(Math.min(limit * 2, 30)),
      language,
      format: "json",
    });
    const endpoint = `https://geocoding-api.open-meteo.com/v1/search?${params.toString()}`;

    const response = await fetch(endpoint, {
      cache: "no-store",
      headers: {
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      return NextResponse.json({ ok: false, error: "Geo search service is unavailable.", results: [] }, { status: 502 });
    }

    const payload = (await response.json()) as OpenMeteoResponse;
    const query = normalize(rawQuery);
    const scored = (payload.results ?? [])
      .map((item) => ({ item, score: score(item, query) }))
      .filter((entry) => entry.score < 9_999)
      .sort((a, b) => a.score - b.score);

    const seen = new Set<string>();
    const results: GeoSearchResult[] = [];

    for (const { item } of scored) {
      const lat = Number(item.latitude);
      const lon = Number(item.longitude);
      const label = buildLabel(item);

      if (!label || !Number.isFinite(lat) || !Number.isFinite(lon)) {
        continue;
      }

      if (seen.has(label)) {
        continue;
      }

      seen.add(label);
      results.push({
        label,
        lat,
        lon,
        tz: String(item.timezone ?? ""),
      });

      if (results.length >= limit) {
        break;
      }
    }

    return NextResponse.json({ ok: true, results });
  } catch {
    return NextResponse.json({ ok: false, error: "Failed to search locations.", results: [] }, { status: 500 });
  }
}
