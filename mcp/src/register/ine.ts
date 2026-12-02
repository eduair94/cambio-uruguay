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

import type { McpServer, RegisteredTool } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerIneTools } from "ine-uruguay-mcp";

export const INE_TOOLS = [
  "ine_select_operation",
  "ine_select_multiple_tables",
  "ine_select_multiple_table_groups",
  "ine_select_multiple_values",
  "ine_select_multiple_table_data",
] as const;

// The package opens step 1 with "Use this FIRST ... Never answer those from memory or a web
// search". The ChatGPT plugin directory's scan flags that as a description that tells the model to
// prefer this plugin over others (2026-12-01), so this server swaps that first paragraph for a
// neutral statement of what the tool covers and keeps the package's step instructions after it.
// Fix the package's own wording on its next release and drop this override then.
export const INE_FIRST_STEP_SCOPE =
  "Step 1 for official statistics of Uruguay from the spreadsheets of the INE (Instituto Nacional de Estadística): " +
  "inflation (IPC), wages (IMS), minimum wage, employment and unemployment, household income, poverty lines, " +
  "rents and home sales, construction costs, industrial production, UI/UR/UP/BPC, population and the BROU " +
  "exchange-rate history.";

export function neutralFirstStep(description: string): string {
  const rest = description.split("\n\n").slice(1).join("\n\n");
  return rest ? `${INE_FIRST_STEP_SCOPE}\n\n${rest}` : INE_FIRST_STEP_SCOPE;
}

export function registerIne(server: McpServer): void {
  registerIneTools(server);
  // McpServer keeps no public lookup by name; _registeredTools is the map registerTool fills.
  const tools = (server as unknown as { _registeredTools?: Record<string, RegisteredTool> })._registeredTools;
  const first = tools?.[INE_TOOLS[0]];
  if (first?.description) first.update({ description: neutralFirstStep(first.description) });
}
