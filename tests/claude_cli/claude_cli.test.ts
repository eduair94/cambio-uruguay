import { afterEach, describe, expect, it, vi } from "vitest";
import { askClaudeCli, ClaudePlanLimit, type CliOptions, type RunCli } from "../../classes/claude_cli";

const line = (event: object): string => `${JSON.stringify(event)}\n`;
const result = (over: object = {}): string =>
  line({ type: "system", subtype: "init", model: "claude-opus-5-6" }) +
  line({
    type: "result",
    is_error: false,
    result: 'Encontré esto:\n{"tasa": 8}',
    total_cost_usd: 0.02,
    modelUsage: { "claude-haiku-5-5": { outputTokens: 4000 }, "claude-opus-5-6": { outputTokens: 900 } },
    ...over,
  });

const ask = async (out: string, over: Partial<CliOptions> = {}) => {
  const run = vi.fn<RunCli>(async () => out);
  const reply = askClaudeCli<{ tasa: number }>("¿tasa?", { system: "Contestás.", model: "opus", ...over }, run);
  await reply.catch(() => undefined);
  return { reply, call: run.mock.calls[0][0] };
};
const valueOf = (args: string[], flag: string): string | undefined => args[args.indexOf(flag) + 1];

afterEach(() => vi.unstubAllEnvs());

describe("una pregunta por el CLI", () => {
  it("nunca lleva una clave de API", async () => {
    for (const name of ["ANTHROPIC_API_KEY", "ANTHROPIC_API_KEYS", "ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_BASE_URL"]) vi.stubEnv(name, "algo");
    vi.stubEnv("CLAUDE_CONFIG_DIR", "otra-cuenta");
    const { call } = await ask(result());
    expect(Object.keys(call.env).filter(name => name.startsWith("ANTHROPIC_"))).toEqual([]);
    expect(call.env.CLAUDE_CONFIG_DIR).toBe("otra-cuenta");
  });

  it("devuelve el JSON del texto y el modelo que contestó, no el que resumió páginas", async () => {
    const { reply } = await ask(result());
    expect(await reply).toMatchObject({ value: { tasa: 8 }, model: "claude-opus-5-6", listPriceUsd: 0.02 });
  });

  it("con esquema vale sólo la respuesta que lo cumple", async () => {
    const schema = { type: "object", properties: { tasa: { type: "number" } }, required: ["tasa"] };
    const good = await ask(result({ structured_output: { tasa: 9 } }), { schema });
    expect((await good.reply)?.value).toEqual({ tasa: 9 });
    expect(JSON.parse(valueOf(good.call.args, "--json-schema")!)).toMatchObject({ additionalProperties: false });
    expect(await (await ask(result(), { schema })).reply).toBeNull();
  });

  it("dice qué páginas encontró y abrió de verdad", async () => {
    const found = line({ type: "user", tool_use_result: { results: [{ content: [{ title: "BROU", url: "https://www.brou.com.uy/a" }] }, "texto"] } });
    const opened = line({ type: "user", tool_use_result: { code: 200, url: "https://www.brou.com.uy/b" } });
    const missing = line({ type: "user", tool_use_result: { code: 404, url: "https://www.brou.com.uy/c" } });
    const { reply } = await ask(found + opened + missing + result(), { web: true });
    expect((await reply)?.pages).toEqual(["https://www.brou.com.uy/a", "https://www.brou.com.uy/b"]);
  });

  it("no tiene herramientas, salvo buscar y abrir páginas si se lo piden", async () => {
    expect(valueOf((await ask(result())).call.args, "--tools")).toBe("");
    expect(valueOf((await ask(result(), { web: true })).call.args, "--tools")).toBe("WebSearch,WebFetch");
  });

  it("manda las imágenes antes de la pregunta, cada una con su rótulo", async () => {
    const data = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
    const { call } = await ask(result(), { images: [{ data, label: "Foto 0" }] });
    expect(JSON.parse(call.input).message.content).toEqual([
      { type: "text", text: "Foto 0" },
      { type: "image", source: { type: "base64", media_type: "image/jpeg", data: data.toString("base64") } },
      { type: "text", text: "¿tasa?" },
    ]);
  });

  it("distingue el cupo terminado de cualquier otra falla", async () => {
    const limit = await ask(result({ is_error: true, result: "You've hit your weekly limit · resets Dec 27" }));
    await expect(limit.reply).rejects.toBeInstanceOf(ClaudePlanLimit);
    const login = await ask(result({ is_error: true, result: "Not logged in · Please run /login" }));
    await expect(login.reply).rejects.toThrow("Not logged in");
    await expect((await ask("")).reply).rejects.toThrow("falló");
  });
});
