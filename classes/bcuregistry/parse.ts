// Lectores puros de las páginas públicas del registro del BCU (Superintendencia de Servicios
// Financieros). Sin red: `fetch.ts` baja el HTML y el JSON, acá sólo se leen.
//
// Tres formas, las tres medidas el 2026-12-11:
// - La LISTA de una categoría (`casas_cambio.aspx`, `emp_Serv_Fin_Lst.aspx`) es una grilla de
//   ASP.NET paginada de a 30 por postback (`__doPostBack(<grilla>, 'Page$2')`): la página 1 trae
//   30 casas de cambio y la 2 otras 13. Sin el postback se pierden las 13.
// - La FICHA de una institución (`InformacionInstitucion.aspx?nroinst=N`) trae nombre de
//   fantasía, dirección, teléfono, web, correo y la tabla `#lstSucursales`. Los ids de sus
//   etiquetas llevan un prefijo que cambia con cada edición del sitio (`ctl00_ctl63_…` en el
//   código viejo de `bcu_details.ts`, `ctl00_ctl66_…` hoy), así que se buscan por SUFIJO.
// - El DETALLE de una sucursal es JSON (`RegistrosHandler.ashx?op=getsucursalbynroinstitucionandnrosucursal`)
//   y no trae coordenadas.
import { load } from "cheerio";

export type RegistryCategory = "casa" | "esf";

export interface RegistryListRow {
  nroinst: string;
  razonSocial: string;
}

export interface InstitutionPage {
  razonSocial: string;
  estado: string;
  nombreFantasia: string;
  address: string;
  phone: string;
  website: string;
  email: string;
  /** NroSucursal de cada fila de `#lstSucursales`, en el orden de la ficha. */
  branchNumbers: string[];
}

export interface BranchDetail {
  n: string;
  name: string;
  address: string;
  locality: string;
  department: string;
  phone: string;
  email: string;
  hours: string;
  notes: string;
  openedAt: string | null;
  closedAt: string | null;
}

const clean = (value: unknown): string =>
  String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();

/** Filas de la grilla: un enlace a la ficha por institución, con su número y razón social. */
export function parseRegistryList(html: string): RegistryListRow[] {
  const $ = load(html);
  const rows: RegistryListRow[] = [];
  const seen = new Set<string>();
  $('a[href*="nroinst="]').each((_, el) => {
    const href = $(el).attr("href") || "";
    const nroinst = /nroinst=(\d+)/i.exec(href)?.[1];
    const razonSocial = clean($(el).text());
    if (!nroinst || !razonSocial || seen.has(nroinst)) return;
    seen.add(nroinst);
    rows.push({ nroinst, razonSocial });
  });
  return rows;
}

/** Campos ocultos del formulario (`__VIEWSTATE`, `__EVENTVALIDATION`…) que el postback reenvía. */
export function hiddenFormFields(html: string): Record<string, string> {
  const $ = load(html);
  const fields: Record<string, string> = {};
  $('input[type="hidden"][name]').each((_, el) => {
    const name = $(el).attr("name");
    if (name) fields[name] = $(el).attr("value") ?? "";
  });
  return fields;
}

/** El destino del postback que pide la página `page` de la grilla, o null si no hay enlace a ella. */
export function pagerTarget(html: string, page: number): string | null {
  const decoded = html.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  const re = /__doPostBack\('([^']+)','Page\$(\d+)'\)/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(decoded))) {
    if (Number(match[2]) === page) return match[1];
  }
  return null;
}

/** La ficha de una institución. Las etiquetas se buscan por sufijo de id (ver arriba). */
export function parseInstitutionPage(html: string): InstitutionPage {
  const $ = load(html);
  const byId = (suffix: string): string => clean($(`[id$="_${suffix}"]`).first().text());
  const branchNumbers: string[] = [];
  $("#lstSucursales tr").each((_, tr) => {
    const row = $(tr);
    const n = clean(row.find("span.sucursal").first().text()) || clean(row.find("td span").first().text());
    if (/^\d+$/.test(n) && !branchNumbers.includes(n)) branchNumbers.push(n);
  });
  return {
    razonSocial: byId("lblRazonSocial"),
    estado: byId("lblEstado"),
    nombreFantasia: byId("lblNombreFantasia"),
    address: byId("lblDireccion"),
    phone: byId("lblTelefono"),
    website: byId("HplPaginaWeb"),
    email: byId("HplCorreoElectronico"),
    branchNumbers,
  };
}

const isoOrNull = (value: unknown): string | null => {
  const text = clean(value);
  if (!text || text === "null") return null;
  // El handler serializa fechas como "/Date(1615600800000)/" o ISO.
  const ms = /\/Date\((-?\d+)/.exec(text)?.[1];
  const date = ms ? new Date(Number(ms)) : new Date(text);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

/** El JSON de una sucursal, o null si el handler no la conoce. */
export function parseBranchDetail(json: unknown, n: string): BranchDetail | null {
  const s = (json as { sucursal?: Record<string, unknown> } | null)?.sucursal;
  if (!s || typeof s !== "object") return null;
  return {
    n: clean(s.NroSucursal ?? n) || n,
    name: clean(s.Nombre),
    address: clean(s.Direccion),
    locality: clean(s.Localidad),
    department: clean(s.Departamento),
    phone: clean(s.Telefono),
    email: clean(s.CorreoElectronico),
    hours: clean(s.Horarios),
    notes: clean(s.Observaciones),
    openedAt: isoOrNull(s.FechaApertura),
    closedAt: isoOrNull(s.FechaCierre),
  };
}

/** Nombre para mostrar: el de fantasía si el BCU lo tiene, si no la razón social. */
export function displayName(page: Pick<InstitutionPage, "nombreFantasia" | "razonSocial">): string {
  return clean(page.nombreFantasia) || clean(page.razonSocial);
}

/** La web tal como la escribió el BCU ("www.x.com.uy", "https://…") a una URL absoluta, o "". */
export function normalizeWebsite(raw: string): string {
  const text = clean(raw);
  if (!text || /^(-|n\/?a|no tiene)$/i.test(text)) return "";
  const withScheme = /^https?:\/\//i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(withScheme);
    return url.hostname.includes(".") ? url.toString() : "";
  } catch {
    return "";
  }
}
