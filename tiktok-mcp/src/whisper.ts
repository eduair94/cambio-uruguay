// The transcript when TikTok publishes none: the video's audio through OpenAI's speech model.
//
// Measured 2026-12-09: of the first two videos with speech that were read for the site (the tolls
// clip of @somosuruguay_ and a S.O.S. Laboral clip about the salario vacacional), neither had a
// `subtitleInfos` track, so `tiktok_video` returned the numbers on screen but not what was SAID.
// This fills that gap and only that gap: TikTok's own track, when there is one, is still preferred
// (free, and already timed).
//
// The key never lives in the repo nor in a machine-wide variable (a global OPENAI_API_KEY breaks the
// Codex CLI on the maintainer's machine): `OPENAI_ENV_FILE` points at a dotenv file read at the
// moment of use, or `OPENAI_API_KEY` is passed in the MCP server's own env. Without either, the tool
// says so and returns the rest of the report.
import { readFile } from "node:fs/promises";
import type { TranscriptCue } from "../../classes/tiktok/transcript";

/** whisper-1: US$ 0.006 per minute. Longer videos are not sent (cost and the API's 25 MB cap). */
export const WHISPER_MAX_SECONDS = 30 * 60;
const MODEL = process.env.TIKTOK_MCP_WHISPER_MODEL || "whisper-1";

/** The value of one variable in a dotenv file (`export`, quotes and comments allowed). */
export function envValue(dotenv: string, name: string): string | null {
  for (const raw of String(dotenv || "").split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(raw);
    if (!match || match[1] !== name) continue;
    let value = match[2]!.trim();
    const quoted = /^(["'])(.*)\1$/.exec(value);
    value = quoted ? quoted[2]! : value.replace(/\s+#.*$/, "");
    return value || null;
  }
  return null;
}

/** The OpenAI key, or null. Read when needed and never logged. */
export async function openaiKey(env: NodeJS.ProcessEnv = process.env): Promise<string | null> {
  if (env.OPENAI_API_KEY) return env.OPENAI_API_KEY;
  if (!env.OPENAI_ENV_FILE) return null;
  try {
    return envValue(await readFile(env.OPENAI_ENV_FILE, "utf8"), "OPENAI_API_KEY");
  } catch {
    return null;
  }
}

/** The cues of a `verbose_json` answer: one per segment, with its start second. */
export function cuesFromWhisper(answer: unknown): TranscriptCue[] {
  const data = answer as { text?: unknown; segments?: Array<{ start?: unknown; text?: unknown }> } | null;
  const cues: TranscriptCue[] = [];
  for (const segment of Array.isArray(data?.segments) ? data!.segments : []) {
    const text = typeof segment?.text === "string" ? segment.text.replace(/\s+/g, " ").trim() : "";
    const start = typeof segment?.start === "number" && segment.start >= 0 ? segment.start : null;
    if (text && start !== null) cues.push({ start, text });
  }
  if (!cues.length && typeof data?.text === "string" && data.text.trim()) cues.push({ start: 0, text: data.text.trim() });
  return cues;
}

/** One call to the transcription endpoint. Throws with the API's status on failure. */
export async function whisperTranscribe(
  audio: Buffer,
  key: string,
  language = "es",
  fetchImpl: typeof fetch = fetch,
): Promise<TranscriptCue[]> {
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(audio)], { type: "audio/mpeg" }), "audio.mp3");
  form.append("model", MODEL);
  form.append("response_format", "verbose_json");
  form.append("language", language);
  const response = await fetchImpl("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { authorization: `Bearer ${key}` },
    body: form,
    signal: AbortSignal.timeout(180_000),
  });
  // The body of an error can echo request details: only the status goes out.
  if (!response.ok) throw new Error(`OpenAI contestó ${response.status}`);
  return cuesFromWhisper(await response.json());
}
