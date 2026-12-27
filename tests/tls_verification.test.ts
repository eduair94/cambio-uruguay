import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "..");
const sources = [
  ...readdirSync(root).filter((name) => name.endsWith(".ts")),
  ...["classes", "scripts"].flatMap((folder) =>
    readdirSync(join(root, folder), { recursive: true })
      .map((name) => `${folder}/${String(name).replace(/\\/g, "/")}`)
      .filter((name) => name.endsWith(".ts")),
  ),
];

/** Checks the certificate itself: only a recently expired one of the right host is accepted. */
const VERIFIES_BY_HAND = "classes/autos/sources/expiredTls.ts";

/**
 * sync.ts read every exchange house with certificate checks off until 2026-12-27, so anyone in the
 * path (the public SOCKS proxies included) could have served the rates the site publishes.
 */
describe("the backend verifies the certificate of what it reads", () => {
  it("finds the sources", () => expect(sources).toContain("sync.ts"));

  it.each(sources.filter((name) => name !== VERIFIES_BY_HAND))("%s", (name) => {
    const code = readFileSync(join(root, name), "utf8").replace(/^\s*(?:\/\/|\*).*$/gm, "");
    expect(code).not.toMatch(/NODE_TLS_REJECT_UNAUTHORIZED|rejectUnauthorized:\s*false/);
  });
});
