type InlineImagePayload = {
  data?: string;
  mimeType?: string;
  mime_type?: string;
};

type GenerateContentResponse = {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
        inlineData?: InlineImagePayload;
        inline_data?: InlineImagePayload;
      }>;
    };
  }>;
  error?: {
    message?: string;
  };
};

const GEMINI_TEXT_MODEL = process.env.GEMINI_TEXT_MODEL ?? "gemini-2.0-flash";
const GEMINI_IMAGE_MODEL = process.env.GEMINI_IMAGE_MODEL ?? "gemini-2.5-flash-image";

function resolveApiKey(): string | null {
  return process.env.GEMINI_API_KEY ?? process.env.GOOGLE_AI_API_KEY ?? process.env.GOOGLE_API_KEY ?? null;
}

function buildGeminiTextUrl(model: string): string {
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
}

function buildGeminiImageUrl(model: string): string {
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function hashSeed(value: string): number {
  let hash = 0;

  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }

  return hash;
}

function hueFromSeed(seed: string, offset: number): number {
  const base = hashSeed(seed) + offset * 97;
  return base % 360;
}

function extractImageData(payload: GenerateContentResponse): { data: string; mimeType: string } | null {
  const parts = payload.candidates?.[0]?.content?.parts ?? [];

  for (const part of parts) {
    const image = part.inlineData ?? part.inline_data;

    if (!image?.data) {
      continue;
    }

    return {
      data: image.data,
      mimeType: image.mimeType ?? image.mime_type ?? "image/png",
    };
  }

  return null;
}

export function createPlaceholderPainting(seed: string, title: string): string {
  const hueA = hueFromSeed(seed, 1);
  const hueB = hueFromSeed(seed, 2);
  const hueC = hueFromSeed(seed, 3);
  const hueD = hueFromSeed(seed, 4);
  const safeTitle = escapeXml(title);

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="760" viewBox="0 0 1200 760">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="hsl(${hueA} 58% 82%)" />
      <stop offset="65%" stop-color="hsl(${hueB} 44% 66%)" />
      <stop offset="100%" stop-color="hsl(${hueC} 48% 56%)" />
    </linearGradient>
    <linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="hsla(${hueD} 36% 64% / 0.84)" />
      <stop offset="100%" stop-color="hsla(${hueC} 42% 42% / 0.88)" />
    </linearGradient>
    <radialGradient id="glow" cx="18%" cy="22%" r="66%">
      <stop offset="0%" stop-color="rgba(255,255,255,0.72)" />
      <stop offset="100%" stop-color="rgba(255,255,255,0)" />
    </radialGradient>
  </defs>
  <rect width="1200" height="760" fill="url(#sky)" />
  <rect y="372" width="1200" height="388" fill="url(#water)" />
  <ellipse cx="260" cy="188" rx="300" ry="156" fill="url(#glow)" />
  <ellipse cx="920" cy="498" rx="360" ry="194" fill="rgba(255,255,255,0.18)" />
  <ellipse cx="690" cy="278" rx="198" ry="106" fill="rgba(255,255,255,0.16)" />
  <path d="M560 430 C560 380, 640 380, 640 430 L640 560 C640 620, 560 620, 560 560 Z" fill="rgba(38,48,78,0.58)" />
  <circle cx="600" cy="360" r="40" fill="rgba(38,48,78,0.58)" />
  <ellipse cx="600" cy="636" rx="80" ry="22" fill="rgba(255,255,255,0.17)" />
  <text x="600" y="708" text-anchor="middle" font-family="Georgia, serif" font-size="44" fill="rgba(255,255,255,0.92)">
    ${safeTitle}
  </text>
</svg>`;

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export async function generateReadingText(prompt: string, fallback: string): Promise<string> {
  const apiKey = resolveApiKey();

  if (!apiKey) {
    return fallback;
  }

  try {
    const response = await fetch(buildGeminiTextUrl(GEMINI_TEXT_MODEL), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.9,
          maxOutputTokens: 720,
        },
      }),
    });

    if (!response.ok) {
      return fallback;
    }

    const data = (await response.json()) as GenerateContentResponse;
    const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("").trim();

    return text || fallback;
  } catch {
    return fallback;
  }
}

async function generatePaintingWithGemini(prompt: string): Promise<string | null> {
  const apiKey = resolveApiKey();

  if (!apiKey) {
    return null;
  }

  try {
    const response = await fetch(buildGeminiImageUrl(GEMINI_IMAGE_MODEL), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: prompt }],
          },
        ],
      }),
    });

    const data = (await response.json()) as GenerateContentResponse;

    if (!response.ok) {
      return null;
    }

    const image = extractImageData(data);

    if (!image) {
      return null;
    }

    return `data:${image.mimeType};base64,${image.data}`;
  } catch {
    return null;
  }
}

export async function generatePainting(
  seed: string,
  title: string,
  prompt?: string,
): Promise<{ paintingUrlOrData: string }> {
  const paintPrompt =
    prompt ??
    [
      "Generate one image only.",
      "Monet-style impressionist oil painting, introspective and atmospheric.",
      "No text, no watermark, no signature.",
      `Theme: ${title}.`,
    ].join("\n");

  const generated = await generatePaintingWithGemini(paintPrompt);

  if (generated) {
    return {
      paintingUrlOrData: generated,
    };
  }

  return {
    paintingUrlOrData: createPlaceholderPainting(seed, title),
  };
}
