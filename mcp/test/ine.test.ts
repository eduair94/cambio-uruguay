// The INE toolset comes from the ine-uruguay-mcp package. What this server owns: the names the
// site lists (register/ine.ts), and that the five-step order survives a stateless HTTP server
// that builds a new McpServer per request — the flow state is per process, keyed by session.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { INE_TOOLS as PACKAGE_TOOLS, registerIneTools, SessionStore, type Catalog, type ParsedTable } from "ine-uruguay-mcp";
import { describe, expect, it } from "vitest";
import { INE_TOOLS, registerIne } from "../src/register/ine";
import { toolsetsFromUrl } from "../src/toolsets";

const catalog: Catalog = {
  generado: "2026-11-29T00:00:00Z",
  operations: [{ Id: 105, Codigo: "ECH-AED", Nombre: "Actividad, empleo y desempleo", Descripcion: "Desempleo por región.", Url: "https://example.org/ech", Tablas: 1, Disponibles: 1 }],
  tables: [{ Id: 354375, Operacion: 105, Nombre: "Tasa de desempleo", Archivo: "ECH0013.xlsx", Url: "https://example.org/ECH0013.xlsx", Pagina: "https://example.org/ech", Estado: "disponible", Periodicidad: "Varias", Desde: "2006", Hasta: "2026-10", Variables: ["Serie (1)"], Series: 1 }],
};
const table: ParsedTable = {
  groups: [{ Id: 1, Nombre: "Serie", values: [{ Id: 1, FK_Variable: 1, Nombre: "Total Pais" }] }],
  series: [{ key: [1], nombre: "Total Pais", observaciones: [{ periodo: "2026-09", fecha: "20260901", valor: 6.8 }, { periodo: "2026-10", fecha: "20261001", valor: 6.51 }] }],
  frequency: "M",
  first: "2026-09",
  last: "2026-10",
  notes: [],
  sheets: [],
};

async function client(sessions: SessionStore, chat: string) {
  const server = new McpServer({ name: "t", version: "0" });
  registerIneTools(server, { catalog, sessions, source: { get: async () => table }, sessionKey: () => chat });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await server.connect(b);
  const c = new Client({ name: "c", version: "0" });
  await c.connect(a);
  return async (name: string, args: Record<string, unknown>) => JSON.parse(((await c.callTool({ name, arguments: args })) as { content: { text: string }[] }).content[0]!.text);
}

describe("INE toolset", () => {
  it("lists the same five names as the package", () => {
    expect([...INE_TOOLS]).toEqual([...PACKAGE_TOOLS]);
  });

  it("is served at /mcp/ine and inside /mcp", () => {
    expect(toolsetsFromUrl("/mcp/ine")).toEqual(["ine"]);
    expect(toolsetsFromUrl("/mcp")).toContain("ine");
  });

  it("keeps the five-step order across per-request servers of one chat, and apart from another chat", async () => {
    const sessions = new SessionStore();
    await (await client(sessions, "chat-a"))("ine_select_multiple_tables", { requests: [{ operation_id: "ECH-AED" }] });
    await (await client(sessions, "chat-a"))("ine_select_multiple_table_groups", { table_ids: ["354375"] });
    await (await client(sessions, "chat-a"))("ine_select_multiple_values", { requests: [{ table_id: "354375", group_id: "1" }] });
    const data = await (await client(sessions, "chat-a"))("ine_select_multiple_table_data", { requests: [{ table_id: "354375", tv: ["1:1"] }] });
    expect(data.results[0].series[0].observaciones).toEqual([{ periodo: "2026-10", valor: 6.51 }]);
    expect(data.results[0].source.table.url).toBe("https://example.org/ECH0013.xlsx");
    const other = await (await client(sessions, "chat-b"))("ine_select_multiple_table_data", { requests: [{ table_id: "354375", tv: ["1:1"] }] });
    expect(other.results[0].error).toMatch(/^BLOCKED/);
  });

  it("describes step 1 without telling the model to prefer it over other sources", async () => {
    const server = new McpServer({ name: "t", version: "0" });
    registerIne(server);
    const [a, b] = InMemoryTransport.createLinkedPair();
    await server.connect(b);
    const c = new Client({ name: "c", version: "0" });
    await c.connect(a);
    const { tools } = await c.listTools();
    const first = tools.find(t => t.name === "ine_select_operation")!;
    // Since ine-uruguay-mcp 0.1.2: the ChatGPT plugin directory scan flagged the old "Use this FIRST
    // ... never from memory or a web search" wording as telling the model to prefer this plugin.
    expect(first.description).toMatch(/STEP 1 of 5/);
    expect(first.description).not.toMatch(/FIRST|Never answer|web search|from memory/);
  });
});
