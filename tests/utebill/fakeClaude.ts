import { __resetAnthropicForTests, __setAnthropicClientFactoryForTests } from "../../classes/anthropic";

const KEY = "ANTHROPIC_API_KEYS";

/** Un Claude que contesta lo que diga el test y guarda lo que se le mandó. */
export function fakeClaude(answer: Record<string, unknown> | string | Error) {
  __resetAnthropicForTests();
  process.env[KEY] = "sk-ant-api-test0001";
  const calls: any[] = [];
  __setAnthropicClientFactoryForTests(() => ({
    messages: {
      stream(params: any) {
        calls.push(params);
        return {
          finalMessage: async () => {
            if (answer instanceof Error) throw answer;
            return {
              model: "claude-haiku-5-5",
              stop_reason: "end_turn",
              content: [{ type: "text", text: typeof answer === "string" ? answer : JSON.stringify(answer) }],
              usage: { input_tokens: 1, output_tokens: 1 },
            };
          },
        };
      },
    },
  }));
  return calls;
}

export function forgetClaude(): void {
  process.env[KEY] = "";
  __setAnthropicClientFactoryForTests(null);
  __resetAnthropicForTests();
}

/** Lo que Claude contesta de la factura inventada de `billPdf.ts`. */
export const AI_READING = {
  tariff: "doble",
  contractedKw: 6,
  periodFrom: "2026-09-30",
  periodTo: "2026-10-31",
  kwhTotal: 1360,
  kwhPeak: 40,
  kwhFlat: 1320,
  kwhValley: null,
  totalUyu: 9353,
  monthlyKwh: [
    { month: "2026-09", kwh: 900 },
    { month: "2026-10", kwh: 1355 },
  ],
};
