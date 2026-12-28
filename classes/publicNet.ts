// Pedidos a direcciones que escribió otro (el sitio web de una ficha de Google Maps): sólo salen a internet.
// En el VPS hay servicios sin clave escuchando en 127.0.0.1, y uno de ellos cobra por pedido. Se controla la
// dirección escrita, cada redirección y la IP a la que resuelve el nombre, que es la que se usa para conectar.
import dns from "dns";
import http from "http";
import https from "https";
import net from "net";
import { publicUrl } from "./incubadoras/http";

const INTERNAL = new net.BlockList();
for (const [range, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 3],
] as const) INTERNAL.addSubnet(range, bits, "ipv4");
for (const [range, bits] of [["::", 127], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8], ["64:ff9b::", 96]] as const) INTERNAL.addSubnet(range, bits, "ipv6");

/** ¿Es una IP de esta máquina o de una red privada? Las IPv4 escritas como IPv6 también. */
export const isInternalAddress = (address: string): boolean => INTERNAL.check(address, net.isIPv6(address) ? "ipv6" : "ipv4");

const lookup: net.LookupFunction = (hostname, options, callback) =>
  dns.lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, "", 0);
    const inside = addresses.find(({ address }) => isInternalAddress(address));
    if (inside || !addresses.length) return callback(Object.assign(new Error(`${hostname} no es una dirección pública`), { code: "EINTERNAL" }), "", 0);
    return options.all ? callback(null, addresses as never) : callback(null, addresses[0].address, addresses[0].family);
  });

/** Opciones de axios para un pedido que no puede terminar adentro. */
export const publicOnly = {
  httpAgent: new http.Agent({ lookup }),
  httpsAgent: new https.Agent({ lookup }),
  proxy: false as const,
  maxRedirects: 5,
  beforeRedirect(next: Record<string, unknown>): void {
    if (!publicUrl(String(next.href ?? ""))) throw new Error("la redirección no va a una dirección pública");
  },
};
