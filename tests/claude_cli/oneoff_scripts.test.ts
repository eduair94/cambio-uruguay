import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const DIR = path.join(__dirname, "..", "..", "scripts", "oneoff");
const API = /classes\/anthropic"|@anthropic-ai\/sdk/;

describe("los scripts que se corren a mano", () => {
  it("le preguntan a Claude por el CLI, no por la API", () => {
    const offenders = readdirSync(DIR, { recursive: true, encoding: "utf8" })
      .filter(file => /\.[cm]?[jt]s$/.test(file))
      .filter(file => API.test(readFileSync(path.join(DIR, file), "utf8")));
    expect(offenders, "usá askClaudeCli de classes/claude_cli.ts").toEqual([]);
  });
});
