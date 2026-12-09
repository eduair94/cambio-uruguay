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
| `tiktok_video` | author, caption, date, length, plays/likes/comments/shares/saves, hashtags, country, the searches TikTok suggests and the **transcript**: TikTok's own when it publishes one, otherwise the audio through OpenAI Whisper (needs a key, see below) |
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

**Whisper fallback.** Many short clips have no TikTok transcript (2 of the first 2 measured on
2026-12-09). Then `tiktok_video` downloads the video to a temp dir, extracts the audio with ffmpeg
and sends it to OpenAI's `whisper-1` (US$ 0.006 a minute; videos over 30 minutes are skipped), and
says in `transcriptNote` that the text is machine-heard. The key is never in the repo nor in a
machine-wide variable: pass the path of a dotenv file that holds `OPENAI_API_KEY` in the server's
own env, read at the moment of use:

```bash
claude mcp add --scope local tiktok -e OPENAI_ENV_FILE=<path to openai.env> -- node --import tsx <repo>/tiktok-mcp/src/index.ts
```

Without it, the report says no key was configured and returns everything else.
`TIKTOK_MCP_WHISPER_MODEL` changes the model.

`--scope local` keeps it to this checkout and out of the versioned config. It imports the shared
readers in `../classes/`, so it runs from the main checkout, not from a worktree without
`node_modules`. `SITE_BASE_URL` points `site_coverage` at another host (default
`https://cambio-uruguay.com`).

Check: `npm run typecheck`; tests live in the root suite (`tests/tiktok/`).

## The collector (`src/collect.ts`)

The same package holds the OMEN 15's half of the weekly TikTok demand queue: `npm run collect`
reads the curated accounts and posts every video to the app. It runs from the box's scheduled task;
see [`docs/app/TIKTOK_DEMAND.md`](../docs/app/TIKTOK_DEMAND.md).
