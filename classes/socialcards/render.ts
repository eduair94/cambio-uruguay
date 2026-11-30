// Draws a social card: the engraving generated for the post (navy ink on white paper, the subject in
// the right half) with the title and the figures set over the empty left half in the site's type.
//
// Satori (layout → SVG) + resvg in WebAssembly (SVG → PNG). WebAssembly on purpose: the VPS is
// CentOS 7, where native image bindings do not load (`sharp` does not, see classes/vision/photos.ts),
// and a wasm module has nothing to link against.
//
// The text is drawn here and never by the image model: GPT Image misspells small text and invents
// digits, and these cards carry the dollar of the day. The model only ever draws the picture.
import fs from "fs";
import path from "path";
import { createRequire } from "module";
import satori from "satori";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import { cardTitle, type SocialCard } from "./card";

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 675;

/** The site's palette (DESIGN.md): navy ink on paper, Ink Blue for the kicker. */
const INK = "#0f2350";
const INK_SOFT = "#45506a";
const INK_BLUE = "#1565c0";
const PAPER = "#ffffff";

let ready: Promise<void> | null = null;
let fonts: { name: string; data: Buffer; weight: 400 | 700 | 800; style: "normal" }[] | null = null;

/** `assets/fonts` at the repository root, from the source tree (tests) or from `dist/` (pm2). */
function fontDir(): string {
  const candidates = [
    path.resolve(__dirname, "../../assets/fonts"),
    path.resolve(__dirname, "../../../assets/fonts"),
    path.resolve(process.cwd(), "assets/fonts"),
  ];
  const found = candidates.find((dir) => fs.existsSync(path.join(dir, "open-sans-latin-800-normal.woff")));
  if (!found) throw new Error(`social cards: fonts not found (looked in ${candidates.join(", ")})`);
  return found;
}

function init(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      const dir = fontDir();
      const read = (file: string) => fs.readFileSync(path.join(dir, file));
      fonts = [
        { name: "Open Sans", data: read("open-sans-latin-800-normal.woff"), weight: 800, style: "normal" },
        { name: "Open Sans", data: read("open-sans-latin-400-normal.woff"), weight: 400, style: "normal" },
        { name: "Open Sans", data: read("open-sans-latin-700-normal.woff"), weight: 700, style: "normal" },
      ];
      const req = createRequire(__filename);
      await initWasm(fs.readFileSync(req.resolve("@resvg/resvg-wasm/index_bg.wasm")));
    })().catch((error) => {
      ready = null;
      throw error;
    });
  }
  return ready;
}

// Satori takes React-shaped objects; no React needed to build them. Every box is a flex box (Satori
// refuses a block with more than one child), and a lone child is passed as itself, not in an array.
type Node = { type: string; props: Record<string, unknown> };
const h = (type: string, style: Record<string, unknown>, ...children: (Node | string | null)[]): Node => {
  const kids = children.filter((c) => c !== null);
  return {
    type,
    props: { style: { display: "flex", ...style }, children: kids.length === 1 ? kids[0] : kids },
  };
};

/** Bigger the shorter it is: one size does not fit "El dólar subió" and a 120-character claim. */
function titleSize(title: string, hasRows: boolean): number {
  const n = title.length;
  if (hasRows) return n <= 28 ? 52 : n <= 50 ? 42 : 34;
  return n <= 36 ? 64 : n <= 60 ? 54 : n <= 90 ? 44 : 38;
}

export interface CardInput {
  card: SocialCard;
  /** The engraving (JPEG/PNG bytes), or null to print on plain paper. */
  background: Buffer | null;
}

export async function renderCardSvg({ card, background }: CardInput): Promise<string> {
  await init();
  const title = cardTitle(card);
  const rows = card.r ?? [];

  const picture = background
    ? h(
        "div",
        { position: "absolute", top: 0, right: 0, width: 1013, height: CARD_HEIGHT, display: "flex" },
        {
          type: "img",
          props: {
            src: `data:${background[0] === 0x89 ? "image/png" : "image/jpeg"};base64,${background.toString("base64")}`,
            width: 1013,
            height: CARD_HEIGHT,
            style: { width: 1013, height: CARD_HEIGHT, objectFit: "cover" },
          },
        }
      )
    : null;

  // The engraving's left half is meant to be empty paper; this keeps it so when the model drew a
  // little too far left. "Never behind a line of text" (DESIGN.md, Engravings).
  const veil = background
    ? h("div", {
        position: "absolute",
        top: 0,
        left: 0,
        width: 760,
        height: CARD_HEIGHT,
        display: "flex",
        backgroundImage: "linear-gradient(90deg, #ffffff 0%, #ffffff 68%, rgba(255,255,255,0) 100%)",
      })
    : null;

  // Every row has the same two lines: what the figure is (and who quotes it), then the figure alone.
  // The name used to sit to the right of the price, aligned on the text baseline, which Satori does
  // not implement: it fell to the bottom of the 44px line and read like a subscript, and the BROU row,
  // which has no name, came out with a different shape than the other two (post of 30/11/2026).
  const rowNodes = rows.map(([label, value, where]) =>
    h(
      "div",
      { display: "flex", flexDirection: "column", marginTop: 18 },
      h(
        "div",
        { display: "flex", fontSize: 22, color: INK_SOFT, fontFamily: "Open Sans", fontWeight: 400 },
        label,
        where ? h("div", { fontWeight: 700, color: INK, marginLeft: 6 }, `· ${where}`) : null
      ),
      h("div", { fontSize: 44, lineHeight: 1.15, color: INK, fontFamily: "Open Sans", fontWeight: 800 }, value)
    )
  );

  const column = h(
    "div",
    {
      position: "absolute",
      top: 52,
      left: 64,
      width: 540,
      height: CARD_HEIGHT - 104,
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
    },
    h(
      "div",
      { display: "flex", flexDirection: "column" },
      card.k
        ? h(
            "div",
            {
              fontSize: 22,
              color: INK_BLUE,
              fontFamily: "Open Sans",
              fontWeight: 700,
              letterSpacing: 1.5,
              textTransform: "uppercase",
              marginBottom: 18,
            },
            card.k
          )
        : null,
      h(
        "div",
        {
          fontSize: titleSize(title, rows.length > 0),
          lineHeight: 1.12,
          color: INK,
          fontFamily: "Open Sans",
          fontWeight: 800,
          letterSpacing: -0.5,
        },
        title
      ),
      ...rowNodes
    ),
    h(
      "div",
      { display: "flex", alignItems: "center" },
      h("div", { width: 40, height: 4, backgroundColor: "#00897b", marginRight: 14 }),
      h("div", { fontSize: 24, color: INK, fontFamily: "Open Sans", fontWeight: 700 }, "cambio-uruguay.com")
    )
  );

  const root = h(
    "div",
    {
      width: CARD_WIDTH,
      height: CARD_HEIGHT,
      display: "flex",
      position: "relative",
      backgroundColor: background ? PAPER : "#f6f7f9",
    },
    picture,
    veil,
    column
  );

  return satori(root as never, { width: CARD_WIDTH, height: CARD_HEIGHT, fonts: fonts as never });
}

export async function renderCardPng(input: CardInput): Promise<Buffer> {
  const svg = await renderCardSvg(input);
  const png = new Resvg(svg, { fitTo: { mode: "width", value: CARD_WIDTH } }).render().asPng();
  return Buffer.from(png);
}
