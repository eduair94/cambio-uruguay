import { spawnSync } from "child_process";
import * as fs from "fs";
import * as path from "path";
import { describe, expect, it } from "vitest";

// El MCP (pm2 currency-mcp) se desplegaba a mano hasta el 2026-12-03: un merge que sólo tocaba mcp/
// no llegaba a producción. Ahora lo despliega scripts/deploy-mcp.sh, llamado al final de
// scripts/deploy-backend.sh, y el workflow corre sus tests y su deploy cuando cambia mcp/.
const ROOT = path.resolve(__dirname, "../..");
const read = (file: string) => fs.readFileSync(path.join(ROOT, file), "utf8");
const mcp = read("scripts/deploy-mcp.sh");
const backend = read("scripts/deploy-backend.sh");
const workflow = read(".github/workflows/deploy.yml");

describe("scripts/deploy-mcp.sh", () => {
  it("es bash válido", () => {
    const result = spawnSync("bash", ["-n", path.join(ROOT, "scripts/deploy-mcp.sh")], { encoding: "utf8" });
    if (result.error) return; // sin bash en esta máquina: lo cubre la CI (ubuntu)
    expect(result.status, result.stderr).toBe(0);
  });

  it("no compila ni recarga si la huella coincide y el MCP está online", () => {
    const skip = mcp.indexOf('[ "$FINGERPRINT" = "$LIVE_FINGERPRINT" ]');
    const install = mcp.indexOf("npm install --no-audit --no-fund");
    expect(skip).toBeGreaterThan(-1);
    expect(mcp.slice(skip, install)).toContain("mcp_online");
    expect(mcp.slice(skip, install)).toContain("exit 0");
    expect(mcp).toContain("git -C \"$REPO_DIR\" rev-parse HEAD:mcp");
  });

  it("compila aparte y escribe la huella después del chequeo y antes del swap", () => {
    const build = mcp.indexOf('--outDir "$STAGING"');
    const sanity = mcp.indexOf('if [ ! -f "$STAGING/index.js" ]');
    const stamp = mcp.indexOf('>"$STAGING/$BUILD_STAMP"');
    const swap = mcp.indexOf('mv "$STAGING" "$MCP_DIR/dist"');
    expect(build).toBeGreaterThan(-1);
    expect(sanity).toBeGreaterThan(build);
    expect(stamp).toBeGreaterThan(sanity);
    expect(swap).toBeGreaterThan(stamp);
  });

  it("si /health no contesta, vuelve al build anterior sin huella y falla", () => {
    const check = mcp.indexOf("if ! healthy; then");
    const rollback = mcp.slice(check, mcp.indexOf("\nfi\n", check));
    expect(check).toBeGreaterThan(mcp.indexOf("restart_mcp\n"));
    expect(rollback).toContain('mv "$PREV" "$MCP_DIR/dist"');
    expect(rollback).toContain('rm -f "$MCP_DIR/dist/$BUILD_STAMP"');
    expect(rollback).toContain("exit 1");
  });

  it("devuelve mcp/package.json después de npm install, para no trabar el próximo pull", () => {
    expect(mcp.indexOf("checkout -- mcp/package.json")).toBeGreaterThan(mcp.indexOf("npm install --no-audit --no-fund"));
  });
});

describe("deploy-backend.sh llama al del MCP", () => {
  it("al final, después del backend y del registro de los jobs, y pasa --force", () => {
    const call = backend.indexOf('bash "$REPO_DIR/scripts/deploy-mcp.sh"');
    expect(call).toBeGreaterThan(backend.indexOf('rm -rf "$PREV"'));
    expect(call).toBeGreaterThan(backend.indexOf('REGISTRATION_PLAN="$(pm2 jlist'));
    expect(backend).toContain('bash "$REPO_DIR/scripts/deploy-mcp.sh" --force');
  });
});

describe("el workflow", () => {
  it("tiene un filtro para mcp/ y corre sus tests", () => {
    expect(workflow).toMatch(/\n {12}mcp:\n {14}- 'mcp\/\*\*'\n {14}- 'scripts\/deploy-mcp.sh'/);
    expect(workflow).toContain("name: MCP unit tests");
  });

  it("despliega cuando cambia sólo mcp/, y nunca con sus tests en rojo", () => {
    const job = workflow.slice(workflow.indexOf("  backend-deploy:"), workflow.indexOf("    runs-on:", workflow.indexOf("  backend-deploy:")));
    expect(job).toContain("mcp-test");
    expect(job).toContain("needs.changes.outputs.mcp == 'true'");
    expect(job).toContain("(needs.mcp-test.result == 'success' || needs.mcp-test.result == 'skipped')");
    const automerge = workflow.slice(workflow.indexOf("  automerge:"));
    expect(automerge).toContain("needs.mcp-test.result");
    expect(automerge).toContain("needs.changes.outputs.mcp == 'true'");
  });
});
