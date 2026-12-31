// How many agencies get a business of Google Maps, with what proof, and how often a match made by name
// alone agrees with the phone or the website the portals show. Only reads.
//
//   npm run panel_google_check -- [--limit=N]
import dotenv from "dotenv";
import "dotenv/config";
dotenv.config({ path: "app/.env", quiet: true });

import { appConnection } from "../../classes/appdb";
import { buildAgencies } from "../../classes/propertypanel/agencies";
import { agencyProfiles, linkBusiness } from "../../classes/propertypanel/business";
import { loadAgencyContacts, readBusinesses } from "../../classes/propertypanel/businessStore";
import { placesReader } from "../../classes/propertypanel/google";
import { loadPanelMarket } from "../../classes/propertypanel/store";

async function main(): Promise<void> {
  process.env.APP_MONGO_URI = process.env.APP_MONGO_URI || process.env.MONGO_URI;
  const limit = Number(process.argv.find(arg => arg.startsWith("--limit="))?.slice(8)) || Infinity;
  await appConnection().asPromise();
  const { adverts } = await loadPanelMarket(new Date());
  const index = buildAgencies(adverts.filter(advert => advert.live).map(({ price, ...advert }) => ({ ...advert, price: price.amount, currency: price.currency })));
  const rows = adverts.map(({ id, department, listingId }) => ({ agencyId: index.of(id)?.agencyId ?? null, agencyBasis: index.of(id)?.basis ?? null, department, listingId }));
  const profiles = agencyProfiles(index.agencies, rows, await loadAgencyContacts()).slice(0, limit);
  const started = Date.now();
  const found = await readBusinesses(profiles, placesReader(process.env.ARMADORES_GMAPS_URL || "http://127.0.0.1:2221"), new Map());
  const volume = { all: 0, linked: 0 }, places = new Map<string, string[]>();
  const count = { agencies: profiles.length, withPhone: 0, linked: 0, phone: 0, website: 0, name: 0, ambiguous: 0, none: 0, unanswered: 0, seconds: Math.round((Date.now() - started) / 1_000) };
  // The proven ones again, without their proof: does the name alone give the same business?
  const blind = { n: 0, same: 0, other: 0, none: 0 };
  const byName: string[] = [], wrong: string[] = [], unlinked: string[] = [];
  for (const profile of profiles) {
    const answer = found.get(profile.id), published = profile.departments.reduce((sum, row) => sum + row.adverts, 0);
    volume.all += published;
    if (profile.phones.size) count.withPhone++;
    if (!answer) { count.unanswered++; continue; }
    const link = linkBusiness(profile, answer);
    if (!link || link === "ambiguous") {
      count[link ?? "none"]++;
      unlinked.push(`${link ?? "none"} | ${profile.names.join(" / ")} | ${profile.departments[0]?.name} ${profile.departments[0]?.adverts} | ${answer.slice(0, 3).map(place => `${place.name} (${place.department})`).join("; ")}`);
      continue;
    }
    count.linked++;
    volume.linked += published;
    places.set(link.main.placeId, [...(places.get(link.main.placeId) ?? []), profile.name]);
    count[link.proof]++;
    if (link.proof === "name") { byName.push(`${profile.names.join(" / ")} | ${profile.departments[0]?.name} → ${link.main.name} | ${link.main.address} | ${link.main.website} | ${link.main.rating} (${link.main.reviews})`); continue; }
    const alone = linkBusiness({ ...profile, phones: new Set(), domains: new Set() }, answer);
    blind.n++;
    if (!alone || alone === "ambiguous") blind.none++;
    else if ([link.main, ...link.offices].some(place => place.placeId === alone.main.placeId)) blind.same++;
    else { blind.other++; wrong.push(`${profile.name}: ${link.proof} ${link.main.name} / name ${alone.main.name}`); }
  }
  console.log(JSON.stringify(count), JSON.stringify(blind), JSON.stringify(volume));
  console.log("one place, several agencies:", JSON.stringify([...places.values()].filter(names => names.length > 1)));
  const every = (list: string[], n: number) => list.filter((_, i) => i % Math.max(1, Math.floor(list.length / n)) === 0).slice(0, n);
  console.log("name and proof disagree:\n  " + wrong.join("\n  "));
  console.log("by name:\n  " + every(byName, 40).join("\n  "));
  console.log("not linked:\n  " + unlinked.slice(0, 40).join("\n  "));
  await appConnection().close();
}
main().then(() => process.exit(0), error => { console.error(error instanceof Error ? error.message : error); process.exit(1); });
