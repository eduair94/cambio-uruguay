// La categoría segura de una falla de red, compartida por los dos proveedores del SERP.
// Nunca devuelve el error, su URL, sus cabeceras ni la respuesta: sólo una categoría.
import axios from "axios";
import type { SerpFailure } from "./classify";

export function failureOf(error: unknown): SerpFailure {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    if (Number.isInteger(status) && status! >= 100 && status! <= 599) {
      return { status: "failed", reason: "http", httpStatus: status };
    }
    if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
      return { status: "failed", reason: "timeout" };
    }
    if (error.request && !error.response) return { status: "failed", reason: "network" };
  }
  return { status: "failed", reason: "unexpected" };
}
