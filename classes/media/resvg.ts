// resvg en WebAssembly, inicializado UNA vez por proceso (`initWasm` tira si se lo llama dos veces).
// WebAssembly a propósito: el VPS es CentOS 7 y ahí los binarios nativos de imagen no cargan.
// Lo comparten las tarjetas sociales (classes/socialcards/render.ts) y los logos de comercios
// (classes/bankoslogos/raster.ts).
import fs from "fs";
import { createRequire } from "module";
import { initWasm, Resvg } from "@resvg/resvg-wasm";

let ready: Promise<void> | null = null;

export function initResvg(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      const req = createRequire(__filename);
      await initWasm(fs.readFileSync(req.resolve("@resvg/resvg-wasm/index_bg.wasm")));
    })().catch((error) => {
      ready = null;
      throw error;
    });
  }
  return ready;
}

export { Resvg };
