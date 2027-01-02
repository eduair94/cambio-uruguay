// The token the OMEN 15 proves itself with to the site (app/server/utils/tiktokDemandIngest.ts). It lives on the box,
// never in the repo.
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

const TOKEN_FILE = process.env.TIKTOK_INGEST_TOKEN_FILE || join(homedir(), ".secrets", "tiktok-ingest.token");

export async function ingestToken(): Promise<string> {
  const value = (process.env.TIKTOK_INGEST_TOKEN || (await readFile(TOKEN_FILE, "utf8").catch(() => ""))).trim();
  if (!/^[a-f0-9]{64}$/.test(value)) throw new Error(`sin token de ingesta (TIKTOK_INGEST_TOKEN o ${TOKEN_FILE})`);
  return value;
}
