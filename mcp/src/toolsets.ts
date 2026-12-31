// Toolsets let a client load only the part it needs: /mcp exposes everything,
// /mcp/alquileres only the rental tools, /mcp/sitio the whole-site search, /mcp/ine the
// official INE Uruguay statistics, and so on
// (stdio: MCP_TOOLSETS=a,b).

export const TOOLSETS = ["cambio", "alquileres", "autos", "computadoras", "productos", "sitio", "ine"] as const;
export type OpenToolset = (typeof TOOLSETS)[number];
/** The account's own toolset is never part of "everything": it exists only behind /mcp/cuenta. */
export type Toolset = OpenToolset | "cuenta";

const isToolset = (value: string): value is OpenToolset => (TOOLSETS as readonly string[]).includes(value);

/** Comma list → known toolsets; empty or all-unknown → every toolset. */
export function parseToolsets(raw?: string | null): OpenToolset[] {
  const picked = String(raw ?? "")
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter(isToolset);
  return picked.length ? TOOLSETS.filter((t) => picked.includes(t)) : [...TOOLSETS];
}

/** The path of a request without its last slash, and its query. Null for one that is no address ("//"). */
export function parseTarget(url: string): { path: string; query: URLSearchParams } | null {
  try {
    const parsed = new URL(url, "http://localhost");
    return { path: parsed.pathname.replace(/\/+$/, ""), query: parsed.searchParams };
  } catch {
    return null;
  }
}

/** `/mcp/cuenta` → the account and everything; `?toolsets=a,b` trims the rest. `/mcp` → all, `/mcp/autos` → ["autos"], `/mcp?toolsets=a,b` → those; any other path → null (404). */
export function toolsetsFromUrl(url: string): Toolset[] | null {
  const target = parseTarget(url);
  if (!target) return null;
  const { path, query } = target;
  if (path === "/mcp/cuenta") return ["cuenta", ...parseToolsets(query.get("toolsets"))];
  if (path === "/mcp") return parseToolsets(query.get("toolsets"));
  const match = /^\/mcp\/([a-z]+)$/.exec(path);
  if (match && isToolset(match[1]!)) return [match[1] as Toolset];
  return null;
}
