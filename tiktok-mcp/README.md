# tiktok-mcp (private)

A stdio MCP server that reads **public** TikTok videos and checks them against what
cambio-uruguay.com already covers, so a Claude session can decide whether a topic deserves a new
page, belongs in an existing one, or neither. Design and measurements:
[`docs/superpowers/specs/2026-12-09-tiktok-mcp-design.md`](../docs/superpowers/specs/2026-12-09-tiktok-mcp-design.md).

**Private on purpose.** It runs on the maintainer's machine and is never deployed nor published:
TikTok's terms do not allow redistributing its videos, and nothing here is meant to. The analysis is
done by the Claude session that calls the tools (no API cost); the server only fetches.

## Tools

| tool | what it returns |
|---|---|
| `tiktok_channel` | the last ~10 public videos of an account (the creator's official embed) |
| `tiktok_video` | author, caption, date, length, plays/likes/comments/shares/saves, hashtags, country, the searches TikTok suggests and the **automatic transcript** when TikTok publishes one |
| `tiktok_frames` | contact sheets (3×2 frames, up to 6) for what the video shows and the transcript does not say; the mp4 is deleted right away. Needs `ffmpeg` on PATH |
| `tiktok_download` | saves the mp4 to `.scratch/tiktok/` (gitignored), for personal viewing only |
| `site_coverage` | what the site's search and the nightly text index return for a topic |

Prompt `analizar_para_el_sitio`: the procedure from videos (or an account) to a verdict per topic —
new page / integrate into an existing one / nothing — with the evidence.

What it never does: request `/search` (disallowed by TikTok's `robots.txt`), log in, store cookies,
or put anyone's video, transcript or personal data on the site. A page cites briefly with a link and
embeds the official player.

## Run

```bash
cd tiktok-mcp && npm install          # once (own package.json; root node_modules must exist too)
claude mcp add --scope local tiktok -- node --import tsx <repo>/tiktok-mcp/src/index.ts
```

`--scope local` keeps it to this checkout and out of the versioned config. It imports the shared
readers in `../classes/`, so it runs from the main checkout, not from a worktree without
`node_modules`. `SITE_BASE_URL` points `site_coverage` at another host (default
`https://cambio-uruguay.com`).

Check: `npm run typecheck`; tests live in the root suite (`tests/tiktok/`).
