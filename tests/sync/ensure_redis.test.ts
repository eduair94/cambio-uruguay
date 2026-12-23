import { spawnSync } from "child_process";
import * as fs from "fs";
import * as path from "path";
import { describe, expect, it } from "vitest";

// El Redis propio de la API (docs/api/REDIS.md). En él vive el medidor de uso, que no se puede
// perder, y comparte servidor con un Redis de otros proyectos que no se puede tocar.
const ROOT = path.resolve(__dirname, "../..");
const read = (file: string) => fs.readFileSync(path.join(ROOT, file), "utf8").replace(/\r\n/g, "\n");
const compose = read("ops/redis/compose.yml");
const ensure = read("scripts/ensure-redis.sh");
const deploy = read("scripts/deploy-backend.sh");
const code = (text: string) => text.replace(/^\s*#.*$/gm, "");

describe("el Redis propio de la API", () => {
  it("no abre ningún puerto: sólo se entra por el socket", () => {
    expect(compose).toContain("network_mode: none");
    expect(compose).toContain("--port 0");
    expect(compose).toContain("--unixsocketperm 700");
    expect(code(compose)).not.toMatch(/^\s*ports:/m);
  });

  it("guarda en disco y, si se llena, no desaloja primero el medidor", () => {
    expect(compose).toContain("--save 300 1");
    expect(compose).toContain("--maxmemory-policy volatile-ttl");
    expect(compose).toMatch(/\/data:\/data$/m);
  });

  it("no toca el Redis compartido ni baja contenedores", () => {
    expect(compose).toContain("container_name: cambio-redis");
    expect(code(ensure) + code(compose)).not.toMatch(/redis-104|compose [^\n]*down|remove-orphans|docker (rm|restart|stop)\b/);
  });

  it("es bash válido", () => {
    const result = spawnSync("bash", ["-n", "scripts/ensure-redis.sh"], { cwd: ROOT, encoding: "utf8" });
    if (result.error) return; // sin bash en esta máquina: lo cubre la CI (ubuntu)
    expect(result.status, result.stderr).toBe(0);
  });

  it("el deploy lo levanta después del pull y antes de recargar la API, y una falla no lo frena", () => {
    const pull = deploy.indexOf("pull --ff-only origin main");
    const call = deploy.indexOf('bash "$REPO_DIR/scripts/ensure-redis.sh"');
    const reload = deploy.indexOf('if [ "$SKIP_BUILD" = "1" ] && api_settled; then');
    expect(call).toBeGreaterThan(pull);
    expect(reload).toBeGreaterThan(call);
    expect(deploy.slice(call, deploy.indexOf("\n", call))).toContain("|| log ");
  });
});
