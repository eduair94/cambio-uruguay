// La red del registro del BCU: listas paginadas por postback, fichas y detalle de sucursales.
// Todo por el agente TLS con las intermedias embebidas (`bcuAgent`): bcu.gub.uy no las manda.
import axios, { type AxiosInstance } from "axios";

import { bcuAgent } from "../bcurates/refresh";
import {
  hiddenFormFields,
  pagerTarget,
  parseBranchDetail,
  parseInstitutionPage,
  parseRegistryList,
  type BranchDetail,
  type InstitutionPage,
  type RegistryCategory,
  type RegistryListRow,
} from "./parse";

export const BCU_BASE = "https://www.bcu.gub.uy";
export const REGISTRY_LISTS: Record<RegistryCategory, string> = {
  casa: `${BCU_BASE}/Servicios-Financieros-SSF/Paginas/casas_cambio.aspx`,
  esf: `${BCU_BASE}/Servicios-Financieros-SSF/Paginas/emp_Serv_Fin_Lst.aspx`,
};
export const institutionUrl = (nroinst: string): string =>
  `${BCU_BASE}/Servicios-Financieros-SSF/Paginas/InformacionInstitucion.aspx?nroinst=${encodeURIComponent(nroinst)}`;
const BRANCH_URL = `${BCU_BASE}/_layouts/15/BCU.Registros/handler/RegistrosHandler.ashx?op=getsucursalbynroinstitucionandnrosucursal`;

const UA = "Mozilla/5.0 (compatible; CambioUruguayBot/1.0; +https://cambio-uruguay.com)";
const MAX_PAGES = 12;

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function client(): AxiosInstance {
  return axios.create({ timeout: 30_000, httpsAgent: bcuAgent(), headers: { "User-Agent": UA }, maxRedirects: 3 });
}

const cookieOf = (setCookie: string[] | string | undefined): string =>
  (Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : []).map((c) => c.split(";")[0]).join("; ");

export interface ListFetch {
  rows: RegistryListRow[];
  /** true si se siguieron todas las páginas que la grilla ofrecía. */
  allPagesRead: boolean;
}

/** Todas las páginas de una lista. Una página que falla corta la lectura y la marca incompleta. */
export async function fetchRegistryList(url: string, http: AxiosInstance = client()): Promise<ListFetch> {
  const first = await http.get<string>(url, { responseType: "text" });
  let html = first.data;
  const cookie = cookieOf(first.headers["set-cookie"]);
  const rows = new Map<string, RegistryListRow>();
  for (const row of parseRegistryList(html)) rows.set(row.nroinst, row);
  for (let page = 2; page <= MAX_PAGES; page++) {
    const target = pagerTarget(html, page);
    if (!target) return { rows: [...rows.values()], allPagesRead: true };
    const form = { ...hiddenFormFields(html), __EVENTTARGET: target, __EVENTARGUMENT: `Page$${page}` };
    try {
      const res = await http.post<string>(url, new URLSearchParams(form).toString(), {
        responseType: "text",
        headers: { "Content-Type": "application/x-www-form-urlencoded", ...(cookie ? { Cookie: cookie } : {}) },
      });
      html = res.data;
    } catch {
      return { rows: [...rows.values()], allPagesRead: false };
    }
    const before = rows.size;
    for (const row of parseRegistryList(html)) rows.set(row.nroinst, row);
    if (rows.size === before) return { rows: [...rows.values()], allPagesRead: false };
    await sleep(400);
  }
  return { rows: [...rows.values()], allPagesRead: false };
}

export async function fetchInstitution(nroinst: string, http: AxiosInstance = client()): Promise<InstitutionPage> {
  const res = await http.get<string>(institutionUrl(nroinst), { responseType: "text" });
  return parseInstitutionPage(res.data);
}

export async function fetchBranch(nroinst: string, n: string, http: AxiosInstance = client()): Promise<BranchDetail | null> {
  const res = await http.post(
    BRANCH_URL,
    { KeyValuePairs: { NroInstitucion: nroinst, NroSucursal: n } },
    { headers: { "Content-Type": "application/json; charset=UTF-8" } }
  );
  return parseBranchDetail(res.data, n);
}

/** Todas las sucursales de una ficha, o null si alguna falló (entonces no se abre ni cierra nada). */
export async function fetchBranches(nroinst: string, numbers: string[], delayMs = 150, http: AxiosInstance = client()): Promise<BranchDetail[] | null> {
  const out: BranchDetail[] = [];
  for (const n of numbers) {
    let detail: BranchDetail | null = null;
    for (let attempt = 0; attempt < 2 && !detail; attempt++) {
      try {
        detail = await fetchBranch(nroinst, n, http);
      } catch {
        await sleep(1500);
      }
    }
    if (!detail) return null;
    out.push(detail);
    await sleep(delayMs);
  }
  return out;
}

export { client as bcuRegistryClient };
