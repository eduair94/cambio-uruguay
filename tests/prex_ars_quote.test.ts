// Cotización ARS→UYU de Prex Argentina (pantalla "¿Cuánto querés enviarte?").
//
// La API argentina cifra todas sus respuestas, así que el test cubre las dos
// mitades: el descifrado (con un sobre real capturado el 2026-11-30) y el
// cálculo `uy_usd.buy / ar_usd.sell` que hace la propia pantalla de la app.
import axios from "axios";
import crypto from "crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CambioPrex, { decryptPrexArResponse, PREX_API_AR, PREX_API_UY } from "../classes/cambios/prex";
import { ProxyFileService } from "../classes/ProxyFileService";

const ENCRYPTED_ERROR =
  "eyJjaXBoZXJ0ZXh0IjoiQ2UrN1wvb1B0ZTdKTldNcHMzNWhvSUJrSVAzRlZqTlE5UXg0WUkrOGVJNHlyR0lIYStCMnpcL3hZc1pOYVp2a0pPZ1BXM1c4SHhX" +
  "YVppckxqUzFnbXMzeEdjdWhucU9VRVQrTTVYSWl4SVV4az0iLCJpdiI6ImJkNjNlMDNiNTRlM2M1NDg0ZjkzMzhmZGY5ZTJiNTk4Iiwic2FsdCI6ImE2ZGZl" +
  "OThjYTU2MWJmYjU1MmEwMTI5ZmQ2MWQwNzMzNmQ3MTk0MjdjMTA1NGRmN2I0MjYwZWNjZmU3ZjkwYWZiMGRmOTI5YjRlNmJjNjQwNTlmZDU4NDNjZDkzMThh" +
  "OGY0MmM3YWY0YzZhNjE4YzU4YzQ3ZmQ0MTVmMzc1ODUzOTdkMDY3YjdkYmZmNTM5MmUyOTk2NzBiMWRjYzNlMDNlMDk1ZGI4YzAyZWM1NGY5OTE3ZWZmZWY1" +
  "OGE0YmI2ZjBhYjE2Mjk3NWE3ODgwMWY3MDI4OGU3OTIwNzc1Mzc0NTNiY2ViNTI1ZWE3YzBjODc3Y2VjZDkxZjQxZTljYzJjNTUzMTg3ODY2MGZhNTY1YTY0" +
  "OGFiMDJjZDY0YThlYjg4YjhlZDI1ZTJiNjFlNTc0MDhhZDNmZGI1ZjdjYmM3MGRmN2I1Y2YxODRmOGVkNzJmYWUwNmIyNmQwZTU4YTgzM2FlYTA3MDA0OTJh" +
  "NzY3NWNhMWU1N2VkYjE3ZjNhMzRiNDY2ZWIwMjY5OTI4NTEwNjA5MDFkZGM2MmJlOWYzMGM5NzQxMWZlN2QwMzMwMTIyMGU1MzE2YjdiODJkM2I0NDIwNGZi" +
  "YzJmOTkzNGVjMTRkNGE1YmM1MWMyMDZjMjNiNDhhNWYyZTQ4YzBkYzVlNzNmOGUzOTVhNjg5ZjI5IiwiaXRlcmF0aW9ucyI6OTk5fQ==3a88b75d83add7dd" +
  "4928c5edb889a276c37a97a2f28115a6e7dcefc64878f035";

// Mismo esquema que usa el servidor para cifrar, con la clave de DESCIFRADO.
function encryptForTest(obj: unknown, keyHex = PREX_AR_DECRYPT_AES_FOR_TEST): string {
  const iv = crypto.randomBytes(16);
  const salt = crypto.randomBytes(32);
  const key = crypto.pbkdf2Sync(keyHex, salt, 999, 32, "sha512");
  const cipher = crypto.createCipheriv("aes-256-cbc", key, iv);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(obj)), cipher.final()]).toString("base64");
  const body = Buffer.from(
    JSON.stringify({ ciphertext, iv: iv.toString("hex"), salt: salt.toString("hex"), iterations: 999 }),
  ).toString("base64");
  return body + crypto.createHmac("sha256", "no-verificamos-el-hmac-en-el-test").update(String(body.length)).digest("hex");
}

const PREX_AR_DECRYPT_AES_FOR_TEST =
  "d8fb637570cc0e85e07441b4ec99d0abc51b90c0f5df2b1e15556e87f2382b0e7d63cf5d6a51a219e376b111bc65a61a62ca0acc9a99fada7b92c6c7349f80414180e40ee3b0dc096e1e5366fc9d627ac7820bd5fe7700b1fb6ab3e3235dab92a9a3503baf126a45bc2b867ebea9973500a944efb009455024f7db8f3ed33be9a58c0a331ee419e563c12c28841a06912fde67d2fdf9c0ba86cc06ed2f8150f197659bb4ebb647726b6d260f0c88d2781ae66d09e16a93268d21c3c67ca0cf971ad8e6c81103dcb5895aba13b00af1a21eaa625c140fdd5d45d13899e5e69acf67c34392a76d9771031ae8ed32518972eadcb9b431b6fd700cb4ada3315f356d";

beforeEach(() => {
  vi.spyOn(ProxyFileService.prototype, "getRandomProxy").mockResolvedValue(null);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

describe("Prex ARS quote", () => {
  it("descifra un sobre real de la API argentina", () => {
    expect(decryptPrexArResponse(ENCRYPTED_ERROR)).toMatchObject({ error: 9990 });
  });

  it("devuelve uy_usd.buy / ar_usd.sell de la respuesta", async () => {
    const get = vi.spyOn(axios, "get").mockImplementation(async (url: string, cfg: any) => {
      if (url === `${PREX_API_UY}/home`) return { status: 200, headers: {}, data: { account_number: "123" } } as any;
      if (url === `${PREX_API_UY}/international-account-info?movements-info=1`) {
        expect(cfg.headers.Authorization).toBe("Bearer login-token");
        return { status: 200, headers: http_enc, data: encryptForTest({ user_id: 585737, token: "ar-token" }, PREX_UY_DECRYPT_AES_FOR_TEST) } as any;
      }
      expect(url.startsWith(`${PREX_API_AR}/v1/users/585737/exchange-quotes?`)).toBe(true);
      expect(cfg.headers.Authorization).toBe("Bearer ar-token");
      return {
        status: 200,
        headers: http_enc,
        data: encryptForTest({
          quotes: { ar_usd: { buy: 1820, sell: 1840 }, uy_usd: { buy: 40.48, sell: 41.2 } },
        }),
      } as any;
    });

    const rate = await new CambioPrex("prex").get_ars_buy("login-token");
    expect(rate).toBeCloseTo(40.48 / 1840, 10);
    expect(get).toHaveBeenCalledTimes(3);
  });

  it("null si falta o es cero alguno de los dos lados", async () => {
    vi.spyOn(axios, "get").mockImplementation(async (url: string) => {
      if (url === `${PREX_API_UY}/home`) return { status: 200, headers: {}, data: {} } as any;
      if (url === `${PREX_API_UY}/international-account-info?movements-info=1`) {
        return { status: 200, headers: http_enc, data: encryptForTest({ user_id: 1, token: "ar" }, PREX_UY_DECRYPT_AES_FOR_TEST) } as any;
      }
      return {
        status: 200,
        headers: http_enc,
        data: encryptForTest({ quotes: { ar_usd: { sell: 0 }, uy_usd: { buy: 40 } } }),
      } as any;
    });
    expect(await new CambioPrex("prex").get_ars_buy("tok")).toBeNull();
  });

  it("BRL: withdrawal es la compra y deposit la venta", async () => {
    const get = vi.spyOn(axios, "get").mockResolvedValue({
      status: 200,
      headers: http_enc,
      data: encryptForTest(
        {
          deposit: { BRL_to_UYU: 7.8144, UYU_to_BRL: 0.12796897724 },
          withdrawal: { BRL_to_UYU: 7.13227513213, UYU_to_BRL: 0.14020771515 },
        },
        PREX_UY_DECRYPT_AES_FOR_TEST,
      ),
    } as any);

    const prex = new CambioPrex("prex");
    expect(await prex.get_brl_rates("tok")).toEqual({ buy: 7.13227513213, sell: 7.8144 });
    expect(await prex.get_brl_buy("tok")).toBeCloseTo(7.13227513213, 10);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it("BRL: null si falta un lado o la compra no es menor que la venta", async () => {
    vi.spyOn(axios, "get").mockResolvedValue({
      status: 200,
      headers: http_enc,
      data: encryptForTest({ deposit: { BRL_to_UYU: 7 }, withdrawal: { BRL_to_UYU: 8 } }, PREX_UY_DECRYPT_AES_FOR_TEST),
    } as any);
    expect(await new CambioPrex("prex").get_brl_rates("tok")).toBeNull();

    vi.spyOn(axios, "get").mockResolvedValue({
      status: 200,
      headers: http_enc,
      data: encryptForTest({ deposit: { BRL_to_UYU: 7.8 }, withdrawal: {} }, PREX_UY_DECRYPT_AES_FOR_TEST),
    } as any);
    expect(await new CambioPrex("prex").get_brl_rates("tok")).toBeNull();
  });

  it("null sin token, sin id o con la cotización rechazada", async () => {
    const prex = new CambioPrex("prex");
    expect(await prex.get_ars_buy("")).toBeNull();

    vi.spyOn(axios, "get").mockResolvedValue({ status: 401, headers: http_enc, data: ENCRYPTED_ERROR } as any);
    expect(await prex.get_ars_buy("tok")).toBeNull();
  });
});

const http_enc = { "x-encrypted-content": "1" };
const PREX_UY_DECRYPT_AES_FOR_TEST =
  "bb136e3e5c930a82a86cf81dec3531bb2cb5eee742847c3237a5c0ee7f52b0ad0a6b6552a9a90ac9c077e5d37f0005b7e974010422b52d6af035b08ffc3ad2640a46a98f9d8a56679b44813ccf352af8e9e69400e53ffbe26d85f590f73b88c46adaaa219cdccd502d98bc1b106750d6d38e807ffe6a38cbd9f80a492c7da7fc9753df972f99d22b730d0001591afbf167d40eb2d7fb160b0ffa18aecfa3d1dca8e3c34729a4ec6622ee6242844190444ed5a967f41f08c1251af7bb30f7b4be1e276819162094b61873faed119aaf823042cc171db484d5504161e0fcd1d8c85bd758f5deffe5b6cf1c63f88429ce5ad127e55d7f4c66424c5ad611c09210e2";
