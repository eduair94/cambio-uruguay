import { expect, it, vi } from "vitest";
import { askGatewayJSON } from "../../classes/claude_gateway";
import { askOpinions, OPINIONS_BATCH } from "../../classes/negocios/opinions";

vi.mock("../../classes/claude_gateway", () => ({ askGatewayJSON: vi.fn(async () => ({ value: { mentions: [] }, model: "haiku" })) }));

it("una tanda llena deja lugar para lo que Claude razona: gastó hasta 1.260 tokens por negocio (29/12/2026)", async () => {
  await askOpinions("dentistas", Array(OPINIONS_BATCH).fill(["Muy amable"]), "2026-12-29");
  expect(vi.mocked(askGatewayJSON).mock.calls[0][0].maxTokens).toBeGreaterThanOrEqual(OPINIONS_BATCH * 1_260 * 1.5);
});
