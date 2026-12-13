// Una sola consulta oficial de publicaciones autorizadas. No abre una sesión del navegador,
// ni registra teléfonos, identificadores, respuestas o credenciales. Ver docs/app/AUTOS_CONTACTOS.md.
import { normalizeCarPhone } from "../../classes/autos/contacts/phones";

type SellerContact = {
  country_code?: string; area_code?: string; phone?: string;
  country_code2?: string; area_code2?: string; phone2?: string;
};
type Item = { id?: string; status_code?: number; body?: { id?: string; seller_contact?: SellerContact } };

function hasPhone(contact?: SellerContact): boolean {
  if (!contact) return false;
  function valid(country: string | undefined, area: string | undefined, phone: string | undefined): boolean {
    const national = String(area ?? "") + String(phone ?? "");
    if (!/^(?:\+?598)?$/.test(country ?? "") || !/^[\d +().-]+$/.test(national) || !phone) return false;
    return normalizeCarPhone(national) !== null;
  }
  return valid(contact.country_code, contact.area_code, contact.phone) ||
    valid(contact.country_code2 || contact.country_code, contact.area_code2, contact.phone2);
}

async function main(): Promise<void> {
  const ids = new Set(process.argv.slice(2));
  const token = process.env.ML_ACCESS_TOKEN?.trim();
  if (!token || !ids.size || ids.size > 20 || [...ids].some(id => !/^MLU\d+$/.test(id))) {
    console.error("Se necesita ML_ACCESS_TOKEN y de 1 a 20 IDs MLU de publicaciones autorizadas.");
    process.exitCode = 1;
    return;
  }
  const url = new URL("https://api.mercadolibre.com/items/bulk");
  url.searchParams.set("ids", [...ids].join(","));
  url.searchParams.set("attributes", "body.id,body.seller_contact");
  const start = Date.now();
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` }, redirect: "error", signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    console.error(`Mercado Libre respondió HTTP ${response.status}. No se pudo medir la cobertura.`);
    process.exitCode = 1;
    return;
  }
  const rows = await response.json() as Item[];
  if (!Array.isArray(rows)) throw new Error();
  const ok = new Set<string>();
  let conTelefono = 0;
  for (const item of rows) {
    const id = item?.id;
    if (!ids.has(id) || ok.has(id) || item.status_code !== 200 || item.body?.id !== id) continue;
    ok.add(id);
    if (hasPhone(item.body.seller_contact)) conTelefono++;
  }
  console.log({ solicitadas: ids.size, leidas: ok.size, sinLectura: ids.size - ok.size, conTelefono, ms: Date.now() - start });
  if (ok.size < ids.size) process.exitCode = 1;
}

main().catch(() => {
  console.error("La consulta no se completó o la respuesta tiene otro formato.");
  process.exitCode = 1;
});
