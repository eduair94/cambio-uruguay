/**
 * Proxy HTTP-CONNECT mínimo y local, para darle al servidor la salida de esta casa
 * por un túnel inverso (el `cf_clearance` de listaspam vale por IP residencial).
 *
 *   npm run listaspam_proxy -- 8899
 *   ssh -f -N -R 127.0.0.1:8899:127.0.0.1:8899 <servidor>
 *
 * Sólo CONNECT, sólo en 127.0.0.1: el túnel es el que decide quién lo usa.
 */
import net from "node:net";

const port = Number(process.argv[2] || 8899);

net
  .createServer((client) => {
    client.once("data", (head) => {
      const match = head.toString("latin1").match(/^CONNECT ([^:]+):(\d+)/i);
      if (!match) return client.end("HTTP/1.1 400 Bad Request\r\n\r\n");
      const upstream = net.connect(Number(match[2]), match[1]);
      upstream.on("error", () =>
        client.end("HTTP/1.1 502 Bad Gateway\r\n\r\n"),
      );
      upstream.once("connect", () => {
        client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
        client.pipe(upstream);
        upstream.pipe(client);
      });
    });
  })
  .listen(port, "127.0.0.1", () =>
    console.log(`proxy de casa en 127.0.0.1:${port}`),
  );
