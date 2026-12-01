# Cambio Uruguay for Claude

Money and prices in Uruguay, answered with the public data of
[cambio-uruguay.com](https://cambio-uruguay.com). Free, with no key and no account.

- **Exchange rates**: buy and sell prices of 45 casas de cambio and banks, refreshed every 5 minutes;
  the best place to buy or sell a currency (boards frozen for weeks are never named best);
  conversions, history and daily news.
- **Rentals**: listings from five portals; a ranking for a household (budget, incomes, where each
  person works or studies); median rent by barrio; a fair-rent estimate; barrio comparisons.
- **Used cars**: listings from ten sources; asking prices by model, year and version; cars asked
  below identical ones; risks the seller declares (debt, crash, papers).
- **Prices**: phones, appliances, chairs, e-scooters, the cost of furnishing a home, signals about
  online stores, official supermarket prices.
- **Guides**: answers from every cambio-uruguay.com page (taxes, customs and courier, cards, salary,
  aguinaldo), with the link and the date the page was read.
- **Official statistics**: inflation, employment, wages and population from INE spreadsheets.

## What it contains

| Part | What it does |
|---|---|
| MCP server `cambio-uruguay` | Remote Streamable HTTP server at `https://mcp.cambio-uruguay.com/mcp`, 34 read-only tools. No authentication. |
| Skill `cambio-uruguay-connector` | Tells Claude which tool answers which question and the rules for the answer (buy vs sell, asking prices, links, no invented contact data). |

## Install

- **Claude Code**: install it from the Claude plugin directory, or add only the server:
  `claude mcp add --transport http cambio-uruguay https://mcp.cambio-uruguay.com/mcp`.
  For the script version of the skill (no MCP needed), see the
  [repository README](https://github.com/eduair94/cambio-uruguay#agent-skill).
- **Claude apps**: Settings → Connectors → Add custom connector → `https://mcp.cambio-uruguay.com/mcp`.

## Data handling

- **No account, no key, no personal profile.** The tools only read public data.
- **What reaches the server**: the arguments of each tool call (for example a barrio, a budget, a
  car model). `rank_rentals_for_household` also receives the incomes and the places you give it, to
  compute the ranking; they are not stored.
- **Addresses**: `geocode_uy_address` and the distance options send the address text to Google Maps
  through the site's own proxy, to turn it into coordinates. Google does not receive your IP. The
  text and its result stay a few minutes in server memory as a cache and are not stored in a database.
- **Logs**: the server does not keep a log of each request. Errors go to technical logs that rotate
  and delete themselves. Cloudflare, which carries all traffic, keeps aggregate statistics (country,
  path, browser) for up to 30 days.
- **Rate counters**: requests are counted by IP for a few days to apply the free limit.
- **Listings belong to their advertisers.** The tools return them so you can search and follow the
  link to the original; contact data is never returned.

Full policy: https://cambio-uruguay.com/privacidad · Terms: https://cambio-uruguay.com/terminos

## Support

https://cambio-uruguay.com/contacto · admin@cambio-uruguay.com

## License

MIT (this plugin). The server's source is in [`mcp/`](https://github.com/eduair94/cambio-uruguay/tree/main/mcp).
