# Cambio Uruguay

Open-source source code of **[cambio-uruguay.com](https://cambio-uruguay.com)** — compare **live buy/sell exchange rates for the US dollar and 14+ currencies across 40+ Uruguayan casas de cambio and banks**, updated continuously. Find the best rate right now, branches on a map, historical charts, and currency/import calculators. Trilingual (ES/EN/PT), free, no signup.

## Links

| | |
|---|---|
| 🌐 Website | https://cambio-uruguay.com |
| 🔌 Public API (read-only, no key) | https://api.cambio-uruguay.com |
| 🤖 MCP server (hosted, no key) | `https://mcp.cambio-uruguay.com/mcp` · [docs](./mcp/README.md) |
| 🧩 Agent Skill + Claude Code plugin | [`skills/cambio-uruguay`](./skills/cambio-uruguay) · [zip](https://github.com/eduair94/cambio-uruguay/releases/download/skill/cambio-uruguay-skill.zip) · [install](#agent-skill) |
| 💬 Bots (Telegram / Discord / Twitter) | [bots/](./bots) |
| ✍️ Articles | https://cambio-uruguay.medium.com |

Key pages: [comparador](https://cambio-uruguay.com) · [conversor](https://cambio-uruguay.com/convertir) · [histórico](https://cambio-uruguay.com/historico) · [mapa de casas](https://cambio-uruguay.com/mapa) · [casas de cambio](https://cambio-uruguay.com/casas-de-cambio) · [retirar efectivo (turistas)](https://cambio-uruguay.com/retirar-efectivo-uruguay).

## MCP server for AI assistants

34 read-only tools (exchange rates, rentals, used cars, prices, site guides, INE statistics) in any
[Model Context Protocol](https://modelcontextprotocol.io) client. Use the hosted server, no key:

```bash
claude mcp add --transport http cambio-uruguay https://mcp.cambio-uruguay.com/mcp
```

Other clients: point them to `https://mcp.cambio-uruguay.com/mcp` (Streamable HTTP). The npm package
`cambio-uruguay-mcp` is behind the hosted server (it has only the 7 exchange-rate tools). See
[mcp/README.md](./mcp/README.md) and [/buscar-con-ia](https://cambio-uruguay.com/buscar-con-ia).

## Agent Skill

[`skills/cambio-uruguay`](./skills/cambio-uruguay) teaches an AI agent to answer money and price
questions about Uruguay with a small Python script (standard library only, no key): rates and the best
casa de cambio, BCU official rate, conversions, history, fuel, rentals, median rent by barrio, used
cars, model prices and the site guides.

| Client | Install |
|---|---|
| Claude Code | `/plugin marketplace add eduair94/cambio-uruguay` then `/plugin install cambio-uruguay@cambio-uruguay` |
| Claude.ai / Claude Desktop | Download [cambio-uruguay-skill.zip](https://github.com/eduair94/cambio-uruguay/releases/download/skill/cambio-uruguay-skill.zip), then Settings → Capabilities → Skills → Upload. Add `api.cambio-uruguay.com` and `cambio-uruguay.com` to the allowed domains. |
| Codex, Gemini CLI, Cursor, Copilot and other agents | `npx skills add eduair94/cambio-uruguay` |
| ChatGPT (plans with skills) | Upload the same zip. |
| Claude API (Skills) | Upload the `skills/cambio-uruguay` folder through the Skills API. |

Standalone, without an agent:

```bash
python3 skills/cambio-uruguay/scripts/cambio-uruguay.py best USD --side buy --amount 1000
python3 skills/cambio-uruguay/scripts/cambio-uruguay.py rentals --department Montevideo --neighborhood Pocitos --bedrooms 2 --max 35000
python3 skills/cambio-uruguay/scripts/cambio-uruguay.py car-prices chevrolet-onix --year 2019
```

A Markdown-only version that drives the MCP server, for the Claude plugin directory, is in
[`plugins/cambio-uruguay`](./plugins/cambio-uruguay).

## Github Page

https://eduair94.github.io/cambio-uruguay/

## Report

https://docs.google.com/document/d/1BBDrsiT778SEIn5hqYltl-7dxQq9dSeG/edit

## Installation

Inside repository folder

```bash
npm install && cd app npm install
```

## Usage

API
```bash
npm run dev
```
APP
Inside /app folder. It will work connected to the official api.
```bash
npm run dev
```

## Team

Developer - [Eduardo Airaudo](https://www.linkedin.com/in/eduardo-airaudo/)<br>
QA (Testing) - [Regina Scagliotti](https://www.linkedin.com/in/reginascagliotti/)

## Contributing

Pull requests are welcome. For major changes, please open an issue first
to discuss what you would like to change.

Please make sure to update tests as appropriate.

## License

[MIT](https://choosealicense.com/licenses/mit/)