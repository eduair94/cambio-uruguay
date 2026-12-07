# ChatGPT plugin (OpenAI plugin directory)

Package for [platform.openai.com/plugins](https://platform.openai.com/plugins): the hosted MCP server
(`https://mcp.cambio-uruguay.com/mcp`, no auth) plus the `cambio-uruguay-connector` skill.

- `plugin.json`: Agent Plugins 1.0.0 manifest with the listing (`extensions.com.openai.interface`) and the
  review block (5 positive and 3 negative test cases).
- `mcp.json`: the one MCP server.
- `build.py`: builds the ZIP. The skill, icon and license come from `plugins/cambio-uruguay`, so the
  repo keeps one copy of each.

```bash
python integrations/chatgpt-plugin/build.py --demo-url https://… --out cambio-uruguay-chatgpt-plugin.zip
```

Without `--demo-url` the ZIP has no `demo_recording_url`; the review needs one.

Before the upload, the OpenAI organization needs a verified developer identity (Settings → General →
Verifications), and the portal asks for a default payment method first. After the upload, the portal
gives a domain-challenge token: serve it as plain text at
`https://cambio-uruguay.com/.well-known/openai-apps-challenge` (a parent domain of the MCP host). It lives in
`app/public/.well-known/openai-apps-challenge`, served as `text/plain` by a route rule in `app/nuxt.config.ts`.
