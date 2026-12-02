// INE Uruguay toolset: the official statistics of Uruguay's Instituto Nacional de Estadística,
// served by the open-source ine-uruguay-mcp package (github.com/eduair94/ine-uruguay-mcp), a
// copy of the design of Spain's INE MCP: five tools called in order, each step BLOCKED until the
// previous ones ran for the same table, every figure returned with its official source.
//
// This server is stateless (a fresh McpServer per HTTP request), so the package keeps the
// five-step flow state in one store per process, keyed by the MCP session id or, for the site
// chat, by the x-mcp-client-session header it sends. The names are repeated here because the
// site tests read them from this file (app/tests/unit/aiSearch.test.ts); test/ine.test.ts
// checks they match the package.

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerIneTools } from "ine-uruguay-mcp";

export const INE_TOOLS = [
  "ine_select_operation",
  "ine_select_multiple_tables",
  "ine_select_multiple_table_groups",
  "ine_select_multiple_values",
  "ine_select_multiple_table_data",
] as const;

export function registerIne(server: McpServer): void {
  registerIneTools(server);
}
