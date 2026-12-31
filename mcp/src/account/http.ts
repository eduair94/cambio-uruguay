// The door with an account: /mcp/cuenta. It says where to ask for access (RFC 9728) and turns away
// whoever comes without it. The open door, /mcp, has no such document: asking there would make a client
// believe it needs an account.

import type { IncomingMessage, ServerResponse } from "node:http";
import { parseTarget } from "../toolsets.js";
import { httpAccountApi, tokenChecker, type AccountApi } from "./api.js";

export const ACCOUNT_PATH = "/mcp/cuenta";
export const METADATA_PATH = `/.well-known/oauth-protected-resource${ACCOUNT_PATH}`;
const SCOPES = ["account:read", "account:write"];

export interface AccountDoorOptions {
  /** Where people reach this server. */
  publicUrl: string;
  /** Where the site's API answers (its address as the issuer never changes). */
  siteBaseUrl: string;
  issuer?: string;
  fetch?: typeof fetch;
}

const pathOf = (url: string) => parseTarget(url)?.path;

export function accountDoor({ publicUrl, siteBaseUrl, issuer = "https://cambio-uruguay.com", fetch }: AccountDoorOptions) {
  const base = publicUrl.replace(/\/$/, "");
  const resource = `${base}${ACCOUNT_PATH}`;
  const metadataUrl = `${base}${METADATA_PATH}`;
  const check = tokenChecker(resource, siteBaseUrl, { fetch });

  function turnAway(res: ServerResponse, status: 401 | 503, sentToken: boolean) {
    const headers: Record<string, string> = { "content-type": "application/json", "cache-control": "no-store" };
    if (status === 401)
      headers["www-authenticate"] = `Bearer ${sentToken ? 'error="invalid_token", ' : ""}resource_metadata="${metadataUrl}", scope="${SCOPES.join(" ")}"`;
    else headers["retry-after"] = "10";
    const message = status === 401 ? "Conectá tu cuenta de cambio-uruguay.com" : "No se pudo comprobar tu cuenta; reintentá en un momento.";
    res.writeHead(status, headers).end(JSON.stringify({ jsonrpc: "2.0", error: { code: -32001, message }, id: null }));
  }

  return {
    isAccountPath: (url: string) => pathOf(url) === ACCOUNT_PATH,

    /** Answers the public document of this door. False when the request was for something else. */
    metadata(req: IncomingMessage, res: ServerResponse): boolean {
      if (pathOf(req.url || "/") !== METADATA_PATH) return false;
      res.writeHead(200, { "content-type": "application/json", "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" });
      res.end(
        JSON.stringify({
          resource,
          resource_name: "Cambio Uruguay con tu cuenta",
          authorization_servers: [issuer],
          scopes_supported: SCOPES,
          bearer_methods_supported: ["header"],
          resource_documentation: `${issuer}/buscar-con-ia#tu-cuenta`,
        })
      );
      return true;
    },

    /** The account behind the request, or null after answering why not. */
    async admit(req: IncomingMessage, res: ServerResponse): Promise<AccountApi | null> {
      const [, token] = /^Bearer\s+(\S+)\s*$/i.exec(req.headers.authorization ?? "") ?? [];
      if (!token) {
        turnAway(res, 401, false);
        return null;
      }
      const checked = await check(token);
      if (!checked.ok) {
        turnAway(res, checked.status, true);
        return null;
      }
      return httpAccountApi(token, checked.scopes, siteBaseUrl, { fetch });
    },
  };
}
