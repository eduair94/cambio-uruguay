// `npm run fb_groups_report -- [--days=7] [--sample=50] [--json]`: the measurement week of the
// Facebook groups reader (docs/app/FB_GRUPOS.md). Read-only: it never writes, never prints an
// author. The APP DB is reachable only from the servers: run it on the VPS, or from the owner's PC
// through `~/.claude/tools/mongo147 run -- npm run fb_groups_report`.
import "dotenv/config";
import { appConnection, appDbConfigured } from "../../classes/appdb";
import { buildFbGroupsReport, handwrittenRentalFacts, type ReportGroup, type ReportPost, type ReportRental } from "../../classes/fbgroups/report";
import { FbGroupModel } from "../../classes/models/FbGroup";
import { FbGroupPostModel } from "../../classes/models/FbGroupPost";
import { RentalListingModel } from "../../classes/models/RentalListing";

const DAY_MS = 86_400_000;
const RENTAL_WINDOW_DAYS = 10;

function flag(name: string, fallback: number): number {
  const raw = process.argv.find(arg => arg.startsWith(`--${name}=`))?.split("=")[1];
  const value = raw === undefined ? fallback : Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

async function main(): Promise<void> {
  if (process.argv.includes("--help")) {
    console.log("npm run fb_groups_report -- [--days=7] [--sample=50] [--json]");
    return;
  }
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI is required");
  const days = flag("days", 7);
  const sampleSize = flag("sample", 0);
  const now = new Date();
  await appConnection().asPromise();

  const since = new Date(now.getTime() - days * DAY_MS).toISOString();
  const posts = (await FbGroupPostModel.find(
    { firstSeen: { $gte: since } },
    { _id: 0, postId: 1, groupIds: 1, kind: 1, kindReason: 1, text: 1, marketplaceItemId: 1, marketplaceItemFrom: 1, itemLinkInText: 1, copyOf: 1, suspectOf: 1, photos: 1, firstSeen: 1 },
  ).maxTimeMS(60_000).lean()) as unknown as ReportPost[];
  const groups = (await FbGroupModel.find({}, { _id: 0, id: 1, kind: 1, reads: 1, lastReadAt: 1 }).lean()) as unknown as ReportGroup[];

  // Only the directory rentals that could match: same price as some handwritten one, seen lately.
  const prices = [...new Set(posts.filter(post => post.kind === "alquiler" && !post.marketplaceItemId)
    .map(post => handwrittenRentalFacts(post.text ?? "")?.price).filter((price): price is number => typeof price === "number"))];
  const rentalSince = new Date(now.getTime() - RENTAL_WINDOW_DAYS * DAY_MS).toISOString().slice(0, 10);
  const rentals = prices.length
    ? ((await RentalListingModel.find(
      { price: { $in: prices }, lastSeen: { $gte: rentalSince } },
      { _id: 0, price: 1, currency: 1, bedrooms: 1, neighborhood: 1 },
    ).maxTimeMS(60_000).lean()) as unknown as ReportRental[])
    : [];
  const meta = (await appConnection().db!.collection("fbgroupmetas").findOne({ key: "state" }, { projection: { _id: 0, day: 1, pages: 1 } })) as { day?: string; pages?: number } | null;

  const report = buildFbGroupsReport({ posts, groups, rentals, meta, now, days, sample: sampleSize });
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }
  const t = report.totals;
  const share = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)} %` : "—");
  console.log(`Grupos de Facebook, últimos ${days} días`);
  console.log(`posts ${t.posts} | con artículo de Marketplace ${t.withItemId}, ${t.itemFromAttachment} del adjunto`);
  console.log(`  del adjunto y con enlace escrito ${t.attachmentWithTextLink}: el enlace nombra el mismo artículo en ${t.attachmentLinkAgrees} (${share(t.attachmentLinkAgrees, t.attachmentWithTextLink)})`);
  console.log(`copias ${t.copies} | sospechosos por foto ${t.suspects} | fotos ${t.photos} en ${t.postsWithPhotos} posts`);
  console.log(`alquileres escritos a mano ${t.handwrittenRentals} | ya en el directorio ${t.handwrittenMatched} (${share(t.handwrittenMatched, t.handwrittenRentals)})`);
  console.log(`páginas del día ${report.pages.day ?? "—"}: ${report.pages.pages}`);
  console.log("\npor tipo:");
  for (const [kind, count] of Object.entries(report.byKind).sort((a, b) => b[1] - a[1])) console.log(`  ${kind.padEnd(16)} ${count}`);
  console.log("\npor grupo (id, tipo, lecturas, posts, posts/día, última lectura):");
  for (const group of [...report.groups].sort((a, b) => b.posts - a.posts)) {
    console.log(`  ${group.id.padEnd(18)} ${group.kind.padEnd(10)} ${String(group.reads).padStart(4)} ${String(group.posts).padStart(5)} ${String(group.postsPerDay).padStart(6)}  ${group.lastReadAt ?? "nunca"}`);
  }
  if (report.sample.length) {
    console.log(`\nmuestra al azar (${report.sample.length}):`);
    for (const row of report.sample) console.log(`  [${row.kind} · ${row.kindReason}] ${row.text}`);
  }
}

main()
  .then(() => process.exit(0))
  .catch(error => {
    // Only the message's first words: a driver error can carry the connection string.
    console.error(`fb_groups_report: ${error instanceof Error ? error.name : "Error"}: ${String(error instanceof Error ? error.message : error).slice(0, 120).replace(/mongodb(\+srv)?:\/\/\S+/g, "mongodb://…")}`);
    process.exit(1);
  });
