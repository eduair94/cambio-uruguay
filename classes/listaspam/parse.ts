import { load } from "cheerio";
import { ListaspamComment, ListaspamReport } from "./types";

const RATING_LABELS: Record<number, string> = {
  1: "Peligroso",
  2: "Malo",
  3: "Neutral",
  4: "Bueno",
  5: "Seguro",
};

const VERDICT_BY_RATING: Record<number, ListaspamReport["verdict"]> = {
  1: "dangerous",
  2: "bad",
  3: "neutral",
  4: "good",
  5: "safe",
};

export const CHALLENGE_TITLE =
  /just a moment|un momento|attention required|stuck looping|verifica que eres humano|listaspam security/i;

const CHALLENGE_MARKUP =
  /just a moment|un momento|verify you are human|completa el captcha/i;

/**
 * Three sheets rotate here: Cloudflare's English and Spanish interstitials and
 * the site's own "ListaSpam security" captcha. None of them has the data
 * skeleton, so the shape decides when the words do not.
 */
export function looksLikeChallenge(html: string): boolean {
  if (html.length < 5_000) return true;
  if (/class="n_reports"/.test(html) && /itemprop="headline"/.test(html))
    return false;
  // The title is the cheapest signal and lives early; the sheet is 400 KB, so the
  // markup scan alone would miss a word that sits past the first block.
  const title = html.match(/<title>([^<]*)/i)?.[1] || "";
  if (CHALLENGE_TITLE.test(title)) return true;
  return CHALLENGE_MARKUP.test(html.slice(0, 8_000));
}

/** Digits only: the site's search only understands the bare number. */
export function normalizePhone(raw: string): string {
  return raw.replace(/\D+/g, "");
}

function count(text: string | null | undefined): number | null {
  if (!text) return null;
  const digits = text.replace(/[^\d]/g, "");
  return digits ? Number(digits) : null;
}

function textOf($: ReturnType<typeof load>, selector: string): string | null {
  const value = $(selector).first().text().replace(/\s+/g, " ").trim();
  return value || null;
}

function ratingOf(title: string | null): number | null {
  const match = (title || "").match(/result-([1-5])/);
  return match ? Number(match[1]) : null;
}

function parseComments($: ReturnType<typeof load>): ListaspamComment[] {
  const comments: ListaspamComment[] = [];
  $("li.comment-box").each((_, element) => {
    const box = $(element);
    const rating = ratingOf(
      (box.find(".phone_rating").first().attr("class") || "").trim(),
    );
    const date =
      box.find("time[itemprop=datePublished]").first().attr("datetime") || null;
    const text = box
      .find("[itemprop=text]")
      .first()
      .text()
      .replace(/\s+/g, " ")
      .trim();
    if (!text) return;
    const callType = box
      .find(".location")
      .first()
      .text()
      .replace(/^\s*Tipo de llamada:\s*/i, "")
      .trim();
    const owner = box
      .find("p.owner")
      .first()
      .text()
      .replace(/^\s*Dueño:\s*/i, "")
      .trim();
    comments.push({
      date,
      rating,
      ratingLabel: rating ? (RATING_LABELS[rating] ?? null) : null,
      callType: callType || null,
      owner: owner || null,
      text,
    });
  });
  return comments;
}

function parseKeywords(
  $: ReturnType<typeof load>,
): { word: string; count: number }[] {
  const cloud = $(".tag_cloud").first();
  if (!cloud.length) return [];
  // `<palabra> <span class="total_keyword">N</span>`: the word is a bare text
  // node, so prev() alone would return the whitespace between them.
  const html = cloud.html() || "";
  const out: { word: string; count: number }[] = [];
  const pattern =
    /([^\s<>][^<>]*?)\s*<span[^>]*class=["'][^"']*total_keyword[^"']*["'][^>]*>\s*(\d+)\s*<\/span>/gi;
  for (const match of html.matchAll(pattern)) {
    // The cloud opens with its own sentence ("... sobre este teléfono son: ").
    const word = match[1]
      .replace(/\s+/g, " ")
      .trim()
      .split(/:\s*/)
      .pop()
      ?.replace(/[.,;]+$/, "")
      .trim();
    if (word) out.push({ word, count: Number(match[2]) });
  }
  return out;
}

function parseReportedTypes(html: string): { type: string; count: number }[] {
  // "catalogadas como <strong>Presunta estafa</strong> (9 veces), …"
  const sentence = html.match(/catalogadas como([\s\S]{0,500}?)<\/p>/i)?.[1];
  if (!sentence) return [];
  const out: { type: string; count: number }[] = [];
  const pattern = /<strong>([^<]+)<\/strong>\s*\((\d+)\s*veces?\)/gi;
  for (const match of sentence.matchAll(pattern))
    out.push({ type: match[1].trim(), count: Number(match[2]) });
  return out;
}

/**
 * Parse one number page. Pure: the caller decides how the HTML was obtained.
 * A challenge sheet parses to null so the caller can solve and retry.
 */
export function parseNumberPage(
  html: string,
  phone: string,
): ListaspamReport | null {
  if (looksLikeChallenge(html)) return null;

  const $ = load(html);
  const ratingBox = $(
    ".data_summary .phone_rating, .rate-and-owner .phone_rating",
  ).first();
  const rating = ratingOf(
    ratingBox.attr("class") || ratingBox.attr("title") || "",
  );
  const reports = count($(".n_reports .result").first().text()) ?? 0;
  const searches = count($(".n_search .result").first().text());
  const notice = textOf($, ".alert_msg .alert_txt");
  const location = textOf($, ".data_location span");
  const prefix =
    $(".data_location a")
      .first()
      .text()
      .replace(/^\s*Prefijo\s*/i, "")
      .trim() || null;

  const report: ListaspamReport = {
    phone: normalizePhone(phone),
    formatted: textOf(
      $,
      ".data_summary .number, .data_top h2, .phone_info .number",
    ),
    url: `https://www.listaspam.com/busca.php?Telefono=${normalizePhone(phone)}`,
    kind: textOf($, ".type_of_call"),
    carrier: textOf($, ".operator"),
    country: location ? location.split(/\s+-\s+/)[0].trim() || null : null,
    prefix,
    rating,
    ratingLabel: rating ? (RATING_LABELS[rating] ?? null) : null,
    verdict: rating
      ? VERDICT_BY_RATING[rating]
      : notice && /sospechos/i.test(notice)
        ? "suspicious"
        : "unknown",
    notice,
    searches,
    lastSearchAt: $(".l_search time").first().attr("datetime") || null,
    reports,
    keywords: parseKeywords($),
    reportedTypes: parseReportedTypes(html),
    comments: parseComments($),
    commentCount: count($("meta[itemprop=commentCount]").attr("content")),
    publishedAt:
      $("meta[itemprop=datePublished]").first().attr("content") || null,
    updatedAt: $("meta[itemprop=dateModified]").first().attr("content") || null,
  };

  const headline = textOf($, "h1[itemprop=headline], h1");
  const shown = headline && headline.match(/([\d\s().+-]{6,})/);
  if (shown) report.formatted = shown[1].trim();

  return report;
}
