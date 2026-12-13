// Cada regla une el texto de UNA sucursal en la página de la empresa con el de UN aviso de ML.
import { load } from "cheerio";
import { CAR_BRANCH_RULES } from "./branchRules";
import { carContactHash } from "./optout";
import { normalizeCarPhone, phonesInLinks, validCarPhone, type CarPhone } from "./phones";
import { fold } from "../normalize";

export const DEALER_WEBS = {
  arispe: CAR_BRANCH_RULES["arispe-prado"],
  fidocar: CAR_BRANCH_RULES["fidocar-costa"],
  silca: CAR_BRANCH_RULES["silca-cruces"],
} as const;
export type DealerWeb = keyof typeof DEALER_WEBS;
export type BranchId = keyof typeof CAR_BRANCH_RULES;

export interface Branch {
  id: BranchId;
  dealer: DealerWeb;
  office: string;
  phones: CarPhone[];
  linkedAccount?: string;
}

const plain = (text: string) => fold(text).replace(/\s+/g, " ").trim();
const interbalnearia = /\binterbalnearia\s*(?:km\.?|kilometro)?\s*22[ ,.]?500\b/;
const pagola = /\bpagola\s+2333\b/;
const route48 = /\bruta\s*48\b/;
const address = { "fidocar-costa": interbalnearia, "silca-cruces": pagola, "silca-piedras": route48 };

export function readBranches(dealer: DealerWeb, html: string): Branch[] {
  const $ = load(html);
  $('head, script, style, noscript, template, [hidden], [aria-hidden="true"]').remove();
  $("[style]").filter((_, el) => /(?:display\s*:\s*none|visibility\s*:\s*hidden)/i.test($(el).attr("style") || "")).remove();
  const hrefs = $("a[href]").toArray().map(a => $(a).attr("href")!.trim());
  $("p,br,div,li,a,span,section,address,strong,h1,h2,h3,h4").before(" ").after(" ");
  const text = plain($("body").text());
  const result: Branch[] = [];
  // El teléfono tiene que estar en la misma frase que la dirección. Si hay dos bloques
  // para una misma sucursal, no se elige el primero.
  function add(id: BranchId, section: RegExp) {
    const hits = [...text.matchAll(section)];
    if (hits.length !== 1) return;
    const phones = hits[0].slice(1).map(normalizeCarPhone).filter((p): p is CarPhone => !!p);
    if (phones.length) result.push({ id, dealer, office: CAR_BRANCH_RULES[id].office, phones });
  }
  if (dealer === "fidocar") {
    add("fidocar-costa",
      /\busados fidocar ruta interbalnearia 22500 ciudad de la costa\s*,\s*canelones uruguay\s+(09\d \d{3} \d{3})\s*-\s*(09\d \d{3} \d{3})\b/g);
  }
  if (dealer === "silca") {
    add("silca-cruces",
      /\bsilca tres cruces gral\.? pagola 2333 esq\.? bv\.? artigas tel\.?\s*(2\d{3} \d{4})\s+ventas\b/g);
    add("silca-piedras",
      /\bsilca las piedras camino pattarino esq\.? ruta 48 tel\.?\s*(2\d{3} \d{4})\s+ventas\b/g);
  }
  if (dealer === "arispe" && /\bg\.?\s*arispe automotores\b/.test(text)) {
    const ids = new Set(hrefs.flatMap(url => {
      const id = url.match(/^https:\/\/vehiculos\.mercadolibre\.com\.uy\/_CustId_(\d+)\/?$/)?.[1];
      return id ? [id] : [];
    }));
    const numbers = [...text.matchAll(/\bcontacto directo\s*(\+5989\d{7})\b/g)];
    const phone = numbers.length === 1 && normalizeCarPhone(numbers[0][1]);
    // La línea visible y el botón de WhatsApp deben coincidir. No se abre el enlace.
    if (ids.size === 1 && phone && phonesInLinks(hrefs.filter(h => h.startsWith("https://wa.me/"))).some(p => p.value === phone.value)) {
      result.push({ id: "arispe-prado", dealer, office: CAR_BRANCH_RULES["arispe-prado"].office,
        linkedAccount: [...ids][0], phones: [phone] });
    }
  }
  return result;
}

export interface DealerAdvert {
  key: string;
  sellerId: string;
  name: string;
  department: string;
  neighborhood: string;
  description: string;
}

const mentions: Record<DealerWeb, RegExp> = {
  fidocar: /\bfidocar\b/,
  silca: /\bsilca\b/,
  arispe: /\barispe\b/,
};

export function matchBranch(ad: DealerAdvert, branches: readonly Branch[], optOuts: ReadonlySet<string>): Branch | null {
  if (!/^\d+$/.test(ad.sellerId)) return null;
  const text = plain(ad.description);
  // Hay avisos de Suartil en la cuenta de Silca y viceversa.
  if (/\b(?:suartil|full\s*cars automoviles)\b/.test(text)) return null;
  const candidates = branches.filter(b => {
    const rule = CAR_BRANCH_RULES[b.id];
    if (!rule || rule.name !== ad.name || rule.url !== DEALER_WEBS[b.dealer]?.url || rule.office !== b.office) return false;
    if (rule.department !== ad.department || rule.neighborhood !== ad.neighborhood) return false;
    if (Object.entries(mentions).some(([k, pattern]) => k !== b.dealer && pattern.test(text))) return false;
    if (b.id === "arispe-prado") return b.linkedAccount === ad.sellerId;
    if (b.linkedAccount || !mentions[b.dealer].test(text) || !address[b.id].test(text)) return false;
    if (b.dealer === "silca" && route48.test(text) && pagola.test(text)) return false;
    return true;
  });
  if (candidates.length !== 1) return null;
  const b = candidates[0];
  const phones = b.phones.filter(p => validCarPhone(p.value) && !optOuts.has(carContactHash(p.value)));
  return phones.length ? { ...b, phones } : null;
}

/** Diez avisos distintos respaldan la dirección de una sucursal. No se propaga su línea
 * a los demás avisos de esa cuenta. El enlace al catálogo de ML es evidencia directa. */
export function matchDealerAds(ads: DealerAdvert[], branches: Branch[], optOuts: ReadonlySet<string>) {
  const matches = new Map<string, { branch: Branch; seller: string; branchAds: number }>();
  for (const ad of ads) {
    const branch = matchBranch(ad, branches, optOuts);
    if (branch) matches.set(ad.key, { branch, seller: ad.sellerId, branchAds: 0 });
  }
  const group = (b: Branch, seller: string) => [b.id, seller].join("/");
  const votes = new Map<string, number>();
  for (const { branch, seller } of matches.values()) {
    const key = group(branch, seller);
    votes.set(key, (votes.get(key) || 0) + 1);
  }
  for (const [key, match] of matches) {
    match.branchAds = votes.get(group(match.branch, match.seller))!;
    if (!match.branch.linkedAccount && match.branchAds < 10) matches.delete(key);
  }
  return matches;
}
