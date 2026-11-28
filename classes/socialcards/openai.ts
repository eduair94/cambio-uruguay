// One call to OpenAI's image API: the engravings behind the social cards, paid with the API credit
// that comes with the owner's ChatGPT plan (a monthly grant, no card on file: when it runs out the
// API answers 429 `credit_balance_exhausted` and nothing is charged).
//
// The key is OPENAI_IMAGES_API_KEY, not OPENAI_API_KEY, on purpose: the `openai` package that
// classes/ai_service.ts uses reads OPENAI_API_KEY by itself, and that client talks to another
// provider (`AI_*`). One variable per use keeps a key from leaking into a client it was not meant for.

export const IMAGE_MODEL = process.env.SOCIAL_IMAGES_MODEL || "gpt-image-2.6-sunburst";
const API = "https://api.openai.com/v1/images/generations";

/** USD per million tokens, for the spend ledger only (the API reports tokens, never money). */
const RATES = { textIn: 5, imageIn: 8, out: 30 };

export function openAiImagesConfigured(): boolean {
  return !!process.env.OPENAI_IMAGES_API_KEY;
}

export interface GeneratedImage {
  image: Buffer;
  costUsd: number;
  model: string;
}

export class CreditsExhaustedError extends Error {}

interface ImagesResponse {
  data?: { b64_json?: string }[];
  usage?: {
    output_tokens?: number;
    input_tokens_details?: { text_tokens?: number; image_tokens?: number };
  };
  error?: { code?: string; message?: string };
}

export function estimateCostUsd(usage: ImagesResponse["usage"]): number {
  if (!usage) return 0.05;
  const textIn = usage.input_tokens_details?.text_tokens ?? 0;
  const imageIn = usage.input_tokens_details?.image_tokens ?? 0;
  const out = usage.output_tokens ?? 0;
  return (textIn * RATES.textIn + imageIn * RATES.imageIn + out * RATES.out) / 1e6;
}

/** A 1536×1024 JPEG at medium quality: about US$ 0.035 measured on 2026-11-28. */
export async function generateImage(prompt: string, timeoutMs = 240_000): Promise<GeneratedImage> {
  const key = process.env.OPENAI_IMAGES_API_KEY;
  if (!key) throw new Error("OPENAI_IMAGES_API_KEY is not set");
  const res = await fetch(API, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: IMAGE_MODEL,
      prompt,
      size: "1536x1024",
      quality: process.env.SOCIAL_IMAGES_QUALITY || "medium",
      output_format: "jpeg",
      output_compression: 82,
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const json = (await res.json().catch(() => ({}))) as ImagesResponse;
  if (!res.ok) {
    const code = json.error?.code ?? "";
    // Only the code and a short message: never the request (it carries the key in its headers).
    const message = `OpenAI ${res.status} ${code}: ${(json.error?.message ?? "").slice(0, 200)}`;
    if (code === "credit_balance_exhausted" || code === "insufficient_quota" || code === "billing_hard_limit_reached") {
      throw new CreditsExhaustedError(message);
    }
    throw new Error(message);
  }
  const b64 = json.data?.[0]?.b64_json;
  if (!b64) throw new Error("OpenAI devolvió una respuesta sin imagen");
  return { image: Buffer.from(b64, "base64"), costUsd: estimateCostUsd(json.usage), model: IMAGE_MODEL };
}
