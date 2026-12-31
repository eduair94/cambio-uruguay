# Deploying the hosted MCP endpoint

The MCP server runs as a pm2 process (`currency-mcp`, defined in the repo-root
`ecosystem.config.js`) in HTTP mode, fronted by nginx at
`https://mcp.cambio-uruguay.com/mcp`. Stateless. `/mcp/cuenta` asks for an account (`docs/api/OAUTH.md`); every other path is open and read-only.

**Since 2026-12-03 a merge deploys it.** `.github/workflows/deploy.yml` runs the MCP tests when
`mcp/` changes (job `MCP unit tests`), and `scripts/deploy-backend.sh` ends by calling
`scripts/deploy-mcp.sh`: it builds into `mcp/dist_staging` only when the fingerprint of `mcp/`
(its git tree + the Node version) differs from the one in the live `mcp/dist/.build-fingerprint`,
swaps, reloads `currency-mcp` and checks `/health`; if it does not answer, the previous build goes
back and the job goes red. `gh workflow run deploy.yml --ref main -f force=true` rebuilds anyway.

What it cannot do for you: bump `ine-uruguay-mcp` inside its current range. `npm install` keeps a
version the server's lockfile already satisfies, so a patch release needs
`npm install ine-uruguay-mcp@^X.Y.Z` on the box once (then `git checkout -- mcp/package.json`).
The steps below are the manual fallback and the first-time setup.

## 1. Build on the server

```bash
ssh root@104.234.204.107 -p 2223
cd /path/to/cambio-uruguay
git pull
# npm install, not npm ci: mcp/package-lock.json is gitignored, so a new dependency
# (ine-uruguay-mcp, a github: dependency built on install) is never in the server's lock.
cd mcp && npm install --no-audit --no-fund && npm run build && cd ..
```

## 2. Start / reload pm2

```bash
pm2 start ecosystem.config.js --only currency-mcp   # first time
pm2 reload currency-mcp                              # subsequent deploys
pm2 save
```

Verify locally on the box:

```bash
curl -s http://localhost:8788/health      # → {"status":"ok","toolsets":[...]}
# tools per toolset (39 at /mcp, 8 at /mcp/alquileres, 6 at /mcp/autos, 5 at /mcp/computadoras, 5 at /mcp/productos, 3 at /mcp/sitio, 5 at /mcp/ine):
curl -s -X POST http://localhost:8788/mcp/alquileres \
  -H "content-type: application/json" -H "accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | grep -o '"name":"[a-z_]*"' | sort -u
```

The site toolsets read `SITE_BASE_URL` (default `https://cambio-uruguay.com`). On the VPS it can
point at the local Nuxt server to skip Cloudflare, but the rental household ranking is rate-limited
per client IP, so keep the public URL unless that limit becomes the bottleneck.

## 3. DNS

Add an `A` record for `mcp.cambio-uruguay.com` → the server IP (same host as the
API). External — done at the domain registrar / DNS provider.

## 4. nginx reverse proxy

`/etc/nginx/sites-available/mcp.cambio-uruguay.com`:

```nginx
server {
    listen 80;
    server_name mcp.cambio-uruguay.com;

    location / {
        proxy_pass http://127.0.0.1:8788;
        proxy_http_version 1.1;

        # Streamable HTTP uses SSE for responses — do not buffer.
        proxy_set_header Connection "";
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 3600s;

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
ln -s /etc/nginx/sites-available/mcp.cambio-uruguay.com /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx
certbot --nginx -d mcp.cambio-uruguay.com    # TLS
```

## 5. Smoke test

```bash
curl -s https://mcp.cambio-uruguay.com/health
# MCP initialize:
curl -s -X POST https://mcp.cambio-uruguay.com/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"curl","version":"0"}}}'
```

Then add it to a client:

```json
{ "mcpServers": { "cambio-uruguay": { "url": "https://mcp.cambio-uruguay.com/mcp" } } }
```
