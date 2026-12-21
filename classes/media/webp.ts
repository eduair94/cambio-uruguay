// Un WebP a PNG, en WebAssembly: resvg 2.6 no abre WebP y el VPS es CentOS 7, donde los binarios
// nativos de imagen (sharp) no cargan. El decodificador es libwebp (@jsquash/webp); el PNG se arma
// acá porque sólo hacen falta tres bloques y zlib ya viene con Node.
import fs from "fs";
import { createRequire } from "module";
import zlib from "zlib";
import decode, { init } from "@jsquash/webp/decode.js";

export interface Pixels {
  width: number;
  height: number;
  /** RGBA, 4 bytes por píxel. */
  data: Uint8Array | Uint8ClampedArray;
}

let ready: Promise<void> | null = null;

function initWebp(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      // El decodificador devuelve un ImageData, que Node no trae.
      const scope = globalThis as { ImageData?: unknown };
      scope.ImageData ??= class {
        constructor(
          readonly data: Uint8ClampedArray,
          readonly width: number,
          readonly height: number
        ) {}
      };
      const wasm = createRequire(__filename).resolve("@jsquash/webp/codec/dec/webp_dec.wasm");
      await init(new WebAssembly.Module(fs.readFileSync(wasm)));
    })().catch((error) => {
      ready = null;
      throw error;
    });
  }
  return ready;
}

/** Los píxeles de un WebP, o null si no se puede abrir (animado, cortado). */
export async function decodeWebp(bytes: Buffer): Promise<Pixels | null> {
  await initWebp();
  try {
    return await decode(Uint8Array.from(bytes).buffer);
  } catch {
    return null;
  }
}

function chunk(type: string, body: Buffer): Buffer {
  const head = Buffer.alloc(4);
  head.writeUInt32BE(body.length);
  const named = Buffer.concat([Buffer.from(type, "latin1"), body]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(zlib.crc32(named));
  return Buffer.concat([head, named, crc]);
}

/** Un PNG RGBA de 8 bits, sin filtros: es un paso intermedio, no lo que se guarda. */
export function encodePng({ width, height, data }: Pixels): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  const stride = width * 4;
  const rows = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) rows.set(data.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", zlib.deflateSync(rows, { level: 1 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
