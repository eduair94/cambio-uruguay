import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// `appModel()` answers `.collection` with `{ name }` only (classes/appdb.ts), but its type is mongoose's
// whole collection, so `XModel.collection.createIndex(...)` compiles and throws in production. That is
// how the first run of currency-autos-care failed (2026-12-03). Use `XModel.createIndexes()` or
// `appConnection().collection(name)`.
const ROOT = join(__dirname, "..", "..");
const files = [
  ...readdirSync(ROOT).filter(name => name.endsWith(".ts")),
  ...(readdirSync(join(ROOT, "classes"), { recursive: true }) as string[]).filter(name => name.endsWith(".ts")).map(name => join("classes", name)),
];

describe("the collection of an app model", () => {
  it("is only read for its name", () => {
    expect(files.length).toBeGreaterThan(100);
    const offenders = files.filter(file => /\b[A-Z]\w*Model\.collection\.(?!name\b)/.test(readFileSync(join(ROOT, file), "utf8")));
    expect(offenders).toEqual([]);
  });
});
