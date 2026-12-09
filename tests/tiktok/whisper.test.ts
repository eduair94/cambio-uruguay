import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { cuesFromWhisper, envValue, openaiKey, whisperTranscribe } from "../../tiktok-mcp/src/whisper";

describe("envValue", () => {
  it("reads one variable of a dotenv file, with export, quotes and comments", () => {
    const file = "# keys\nOTHER=1\nexport OPENAI_API_KEY=\"sk-test\"\n";
    expect(envValue(file, "OPENAI_API_KEY")).toBe("sk-test");
    expect(envValue("OPENAI_API_KEY=sk-x # comment\r\n", "OPENAI_API_KEY")).toBe("sk-x");
    expect(envValue("OPENAI_API_KEY=\n", "OPENAI_API_KEY")).toBeNull();
    expect(envValue("NOT_IT=1", "OPENAI_API_KEY")).toBeNull();
  });
});

describe("openaiKey", () => {
  it("prefers the server's env and falls back to the dotenv file it points at", async () => {
    expect(await openaiKey({ OPENAI_API_KEY: "sk-env" })).toBe("sk-env");
    const dir = await mkdtemp(join(tmpdir(), "whisper-"));
    try {
      const file = join(dir, "openai.env");
      await writeFile(file, "OPENAI_API_KEY=sk-file\n");
      expect(await openaiKey({ OPENAI_ENV_FILE: file })).toBe("sk-file");
      expect(await openaiKey({ OPENAI_ENV_FILE: join(dir, "missing.env") })).toBeNull();
      expect(await openaiKey({})).toBeNull();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("cuesFromWhisper", () => {
  it("keeps one cue per segment with its start, or the whole text when there are no segments", () => {
    expect(cuesFromWhisper({ text: "a b", segments: [{ start: 0, text: " a " }, { start: 3.5, text: "b" }, { start: 5, text: "  " }] })).toEqual([
      { start: 0, text: "a" },
      { start: 3.5, text: "b" },
    ]);
    expect(cuesFromWhisper({ text: "solo texto" })).toEqual([{ start: 0, text: "solo texto" }]);
    expect(cuesFromWhisper(null)).toEqual([]);
  });
});

describe("whisperTranscribe", () => {
  it("posts the audio as a form with the model and the language", async () => {
    const fetchImpl = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({ segments: [{ start: 0, text: "hola" }] })));
    const cues = await whisperTranscribe(Buffer.from("mp3"), "sk-test", "es", fetchImpl as unknown as typeof fetch);
    expect(cues).toEqual([{ start: 0, text: "hola" }]);
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toBe("https://api.openai.com/v1/audio/transcriptions");
    expect((init!.headers as Record<string, string>).authorization).toBe("Bearer sk-test");
    const form = init!.body as FormData;
    expect(form.get("model")).toBe("whisper-1");
    expect(form.get("language")).toBe("es");
    expect(form.get("response_format")).toBe("verbose_json");
  });

  it("fails with the status only, never the body", async () => {
    const fetchImpl = vi.fn(async () => new Response("details sk-test", { status: 401 }));
    await expect(whisperTranscribe(Buffer.from("mp3"), "sk-test", "es", fetchImpl as unknown as typeof fetch)).rejects.toThrow(/^OpenAI contestó 401$/);
  });
});
