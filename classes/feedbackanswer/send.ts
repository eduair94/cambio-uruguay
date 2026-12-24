// The way out: the site's own route, which finds the message, takes the address the person left, answers
// once and copies the owner. Its token can do nothing else.
import axios from "axios";
import { createHmac } from "crypto";
import { SITE } from "./check";

/** Same label as app/server/utils/feedbackReply.ts (tests/feedbackanswer/run.test.ts). */
export const REPLY_TOKEN_LABEL = "cambio-uruguay/feedback-reply/v1";

export type SendResult = "sent" | "closed" | "refused" | "retry";

/** 409: somebody answered first. 404 and 410: there is nobody left to answer. 400: the text is not acceptable. */
export const resultOf = (status: number): SendResult => {
  if (status === 200) return "sent";
  if (status === 409 || status === 404 || status === 410) return "closed";
  return status === 400 ? "refused" : "retry";
};

export async function sendReply(at: Date, text: string): Promise<SendResult> {
  const adminToken = process.env.API_ADMIN_TOKEN;
  if (!adminToken) throw new Error("API_ADMIN_TOKEN is not set: the reply route needs its derived token");
  const token = createHmac("sha256", adminToken).update(REPLY_TOKEN_LABEL).digest("hex");
  try {
    const { status } = await axios.post(
      `${SITE}/api/site-feedback-reply`,
      { at: at.toISOString(), text },
      { headers: { "x-reply-token": token }, timeout: 40_000, validateStatus: () => true }
    );
    return resultOf(status);
  } catch {
    // The mail may have gone out: the route claims the message first, so asking again cannot double it.
    return "retry";
  }
}
