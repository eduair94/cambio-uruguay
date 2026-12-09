// tiktok-mcp: a private stdio MCP server that reads public TikTok videos and checks them against
// what cambio-uruguay.com already covers, so a Claude session can decide whether a topic deserves a
// new page, belongs in an existing one, or neither. Design:
// docs/superpowers/specs/2026-12-09-tiktok-mcp-design.md. Private on purpose (README.md).
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { ANALYSIS_PROMPT } from "./prompt";
import { channelVideos, downloadToScratch, siteCoverage, ToolError, videoFrames, videoReport } from "./tools";

const READ_ONLY = { readOnlyHint: true, openWorldHint: true } as const;
const videoUrl = z.string().min(10).max(300).describe("URL del video: https://www.tiktok.com/@cuenta/video/<id> o un enlace corto vt.tiktok.com/…");

type Content = { type: "text"; text: string } | { type: "image"; data: string; mimeType: string };

function answer(content: Content[]) {
  return { content };
}

const json = (value: unknown): Content => ({ type: "text", text: JSON.stringify(value, null, 2) });

/** A tool failure the session can read and act on, instead of a protocol error. */
function safe<A>(run: (input: A) => Promise<{ content: Content[] }>) {
  return async (input: A) => {
    try {
      return await run(input);
    } catch (error) {
      const message = error instanceof ToolError ? error.message : `Error inesperado: ${error instanceof Error ? error.message : String(error)}`;
      return { content: [{ type: "text" as const, text: message }], isError: true };
    }
  };
}

const server = new McpServer({ name: "tiktok-mcp", version: "0.1.0" });

server.registerTool(
  "tiktok_channel",
  {
    title: "Últimos videos de una cuenta de TikTok",
    description:
      "Los últimos videos públicos de una cuenta (la inserción oficial del creador, ~10 videos): id, URL, texto y fecha. Para elegir qué videos analizar con tiktok_video.",
    inputSchema: { handle: z.string().min(1).max(120).describe('Cuenta: "@usuario", "usuario" o la URL del perfil.') },
    annotations: READ_ONLY,
  },
  safe(async ({ handle }: { handle: string }) => {
    const read = await channelVideos(handle);
    return answer([
      json({
        cuenta: read.nickname,
        videos: read.videos.map(v => ({ url: v.url, texto: v.caption, fecha: new Date(v.createTime * 1000).toISOString().slice(0, 10) })),
        aviso: read.failure,
      }),
    ]);
  }),
);

server.registerTool(
  "tiktok_video",
  {
    title: "Un video de TikTok con su transcripción",
    description:
      "Datos públicos de un video: autor, texto, fecha, duración, reproducciones, me gusta, comentarios, guardados, hashtags, país, búsquedas que TikTok sugiere y la TRANSCRIPCIÓN de lo que se dice: la de TikTok cuando la publica y, si no, la del audio por Whisper (OpenAI), marcada en transcriptNote. Es la base para analizar el tema.",
    inputSchema: {
      url: videoUrl,
      timestamps: z.boolean().optional().describe("Transcripción con minuto:segundo por frase (para citar o ubicar un cuadro). Por defecto, texto corrido."),
    },
    annotations: READ_ONLY,
  },
  safe(async ({ url, timestamps }: { url: string; timestamps?: boolean }) => answer([json(await videoReport(url, Boolean(timestamps)))])),
);

server.registerTool(
  "tiktok_frames",
  {
    title: "Cuadros de un video de TikTok",
    description:
      "Baja el video a una carpeta temporal, saca cuadros a intervalos fijos en hojas de 3×2 (hasta 6 hojas) y las devuelve como imágenes; el video se borra enseguida. Para ver lo que el video MUESTRA (carteles, precios en pantalla, capturas) y la transcripción no dice.",
    inputSchema: {
      url: videoUrl,
      everySec: z.number().int().min(1).max(60).optional().describe("Segundos entre cuadros. Por defecto, el que hace entrar el video entero en 6 hojas."),
    },
    annotations: READ_ONLY,
  },
  safe(async ({ url, everySec }: { url: string; everySec?: number }) => {
    const frames = await videoFrames(url, everySec);
    return answer([
      { type: "text", text: `${frames.sheets.length} hojas de ${frames.url}. Cada hoja: 6 cuadros, de izquierda a derecha y de arriba abajo, uno cada ${frames.everySec} s (la hoja N empieza en el segundo ${frames.everySec * 6}×(N−1)).` },
      ...frames.sheets.map(sheet => ({ type: "image" as const, data: sheet.toString("base64"), mimeType: "image/jpeg" })),
    ]);
  }),
);

server.registerTool(
  "tiktok_download",
  {
    title: "Guardar un video de TikTok",
    description:
      "Guarda el mp4 en .scratch/tiktok/ del repo (fuera de git) para mirarlo. Uso personal: un video de otro nunca se sube al sitio; en una página se inserta el reproductor oficial con su enlace.",
    inputSchema: { url: videoUrl },
    annotations: { readOnlyHint: false, openWorldHint: true },
  },
  safe(async ({ url }: { url: string }) => {
    const saved = await downloadToScratch(url);
    return answer([json({ archivo: saved.path, megabytes: Math.round((saved.bytes / 1_048_576) * 10) / 10 })]);
  }),
);

server.registerTool(
  "site_coverage",
  {
    title: "Qué dice cambio-uruguay.com de un tema",
    description:
      "Busca un tema en el sitio: las páginas a las que lleva el buscador y los pasajes del texto de las páginas (índice nocturno). Si no aparece nada pertinente, el tema no está cubierto; si aparece una página del tema, la decisión es integrar ahí.",
    inputSchema: { query: z.string().min(2).max(200).describe('El tema en las palabras de la gente: "alquiler monoambiente montevideo", "comprar dólares en el exterior".') },
    annotations: READ_ONLY,
  },
  safe(async ({ query }: { query: string }) => answer([json(await siteCoverage(query))])),
);

server.registerPrompt(
  "analizar_para_el_sitio",
  {
    title: "Analizar videos de TikTok para el sitio",
    description: "Procedimiento: de uno o más videos (o una cuenta) a un veredicto — página nueva, integrar en una existente, o nada — con la evidencia.",
    argsSchema: { fuente: z.string().describe("URL de un video, varias separadas por espacios, o una cuenta (@usuario).") },
  },
  ({ fuente }: { fuente: string }) => ({
    messages: [{ role: "user", content: { type: "text", text: `${ANALYSIS_PROMPT}\n\nFuente: ${fuente}` } }],
  }),
);

async function main() {
  await server.connect(new StdioServerTransport());
}

main().catch(error => {
  console.error("[tiktok-mcp]", error);
  process.exit(1);
});
