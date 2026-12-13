import axios from "axios";
import { robotsAllows } from "../../bankosbrands/site";
import { CAR_CATALOG_FRESH_DAYS, dealerNameOf } from "../project";
import type { CarListing } from "../types";
import { CAR_BRANCH_RULES } from "./branchRules";
import { CAR_CONTACT_MAX_AGE_DAYS, type CarContactRecord } from "./build";
import { DEALER_WEBS, matchDealerAds, readBranches, type DealerAdvert, type DealerWeb, type Branch } from "./dealerWeb";

export interface BranchSnapshot {
  dealer: DealerWeb;
  observedAt: string;
  branches: Branch[];
}

const DAY = 86_400_000;
const fresh = (at: string, now: number, days: number) => {
  const age = now - Date.parse(at);
  return age >= 0 && age <= days * DAY;
};

// No hay enlaces descubiertos que seguir. Sólo se lee la página propia de cada empresa.
// null indica caída transitoria. Una negativa o un número retirado anulan el dato previo.
export async function readBranchSite(dealer: DealerWeb): Promise<Branch[] | null> {
  const url = new URL(DEALER_WEBS[dealer].url);
  const get = (href: string) => axios.get<string>(href, {
    headers: { "User-Agent": "CambioUruguay/1.0 (https://cambio-uruguay.com)" },
    timeout: 12_000, maxRedirects: 0, maxContentLength: 3_000_000, responseType: "text", validateStatus: () => true,
  });
  try {
    const robots = await get(url.origin + "/robots.txt");
    if (robots.status >= 500 || robots.status === 429) return null;
    if (![404, 410].includes(robots.status) && (robots.status !== 200 ||
      !robotsAllows(robots.data, url.pathname, "cambiouruguay") || !robotsAllows(robots.data, url.pathname))) return [];
    const page = await get(url.href);
    if (page.status >= 500 || page.status === 429) return null;
    if (page.status !== 200 || !/^text\/html\b/i.test(String(page.headers["content-type"] || ""))) return [];
    return readBranches(dealer, page.data);
  } catch { return null; }
}

/** Una lectura por día por sitio, incluida la primera horaria después de activar el cruce.
 * Si falla una web se reintenta en la próxima corrida sin renovar la fecha de sus teléfonos. */
export async function refreshBranchSites(previous: BranchSnapshot[], sites: DealerWeb[], now: Date, read = readBranchSite) {
  let changed = false;
  const snapshots = await Promise.all(sites.map(async dealer => {
    const last = previous.find(s => s.dealer === dealer && fresh(s.observedAt, now.getTime(), CAR_CONTACT_MAX_AGE_DAYS));
    if (last && fresh(last.observedAt, now.getTime(), 1)) return last;
    const branches = await read(dealer);
    if (!branches) return last;
    changed = true;
    return { dealer, observedAt: now.toISOString(), branches };
  }));
  return { changed, snapshots: snapshots.filter((s): s is BranchSnapshot => !!s) };
}

/** El respaldo se evalúa contra el catálogo completo ya deduplicado, nunca contra la
 * cola limitada de ML. Sólo se agregan claves sin otra vía de contacto. */
export function branchContacts(listings: readonly CarListing[], snapshots: readonly BranchSnapshot[],
  existing: ReadonlySet<string>, optOuts: ReadonlySet<string>, now: Date): CarContactRecord[] {
  const time = now.getTime();
  const observed = new Map<string, number>();
  const branches: Branch[] = [];
  for (const site of snapshots) {
    if (!fresh(site.observedAt, time, CAR_CONTACT_MAX_AGE_DAYS)) continue;
    for (const branch of site.branches) {
      if (branch.dealer !== site.dealer) continue;
      branches.push(branch);
      observed.set(branch.id, Date.parse(site.observedAt));
    }
  }
  if (!branches.length) return [];
  const ads: DealerAdvert[] = [];
  const readAt = new Map<string, number>();
  const names = new Set<string>(Object.values(DEALER_WEBS).map(d => d.name));
  for (const car of listings) {
    if (car.source !== "mercadolibre" || car.sellerType !== "dealer" || !car.sellerId || !car.detail?.active) continue;
    if (!fresh(car.lastSeen, time, CAR_CATALOG_FRESH_DAYS) || !fresh(car.detail.readAt, time, CAR_CONTACT_MAX_AGE_DAYS)) continue;
    const name = dealerNameOf(car);
    if (!name || !names.has(name) || !car.department || !car.neighborhood) continue;
    if (!/^MLU\d+$/.test(car.id) || car.key !== "ml-" + car.id ||
      !car.permalink.startsWith("https://auto.mercadolibre.com.uy/MLU-" + car.id.slice(3) + "-")) continue;
    ads.push({ key: car.key, name, sellerId: car.sellerId, department: car.department,
      neighborhood: car.neighborhood, description: car.detail.description });
    readAt.set(car.key, Date.parse(car.detail.readAt));
  }
  const records: CarContactRecord[] = [];
  for (const [key, { branch, branchAds }] of matchDealerAds(ads, branches, optOuts)) {
    if (existing.has(key)) continue;
    const rule = CAR_BRANCH_RULES[branch.id];
    records.push({
      key, source: "mercadolibre", sellerType: "dealer", origin: "dealer_branch", phones: branch.phones,
      sourceUrl: rule.url, observedAt: new Date(Math.min(observed.get(branch.id)!, readAt.get(key)!)).toISOString(),
      dealer: null, accountTwins: null, branchId: branch.id, branchEvidence: rule.evidence, branchAds,
    });
  }
  return records;
}
