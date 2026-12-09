import type tls from "node:tls";
import { describe, expect, it } from "vitest";
import { expiredTlsVerdict } from "../../classes/autos/sources/expiredTls";

const HOST = "vehiculos.xn--dueodirecto-3db.com.uy";
const cert = (validTo: string, names = `DNS:${HOST}, DNS:www.${HOST}`): tls.PeerCertificate =>
  ({ subject: { CN: `www.${HOST}` }, subjectaltname: names, valid_to: validTo }) as unknown as tls.PeerCertificate;
const EXPIRED_AT = "Nov 20 05:23:53 2026 GMT";
const now = new Date("2026-12-09T12:00:00Z");

describe("expiredTlsVerdict", () => {
  it("accepts a certificate that verified", () => {
    expect(expiredTlsVerdict({ authorized: true, authorizationError: null, host: HOST, cert: cert(EXPIRED_AT), now })).toBeNull();
  });

  it("accepts a chain that verified except for the date, for the host it names, inside the grace window", () => {
    expect(expiredTlsVerdict({ authorized: false, authorizationError: "CERT_HAS_EXPIRED", host: HOST, cert: cert(EXPIRED_AT), now })).toBeNull();
  });

  it("refuses every other chain failure", () => {
    for (const code of ["DEPTH_ZERO_SELF_SIGNED_CERT", "SELF_SIGNED_CERT_IN_CHAIN", "UNABLE_TO_VERIFY_LEAF_SIGNATURE", "CERT_SIGNATURE_FAILURE", "CERT_NOT_YET_VALID"]) {
      expect(expiredTlsVerdict({ authorized: false, authorizationError: code, host: HOST, cert: cert(EXPIRED_AT), now })).toBe(`certificado inválido ${code}`);
    }
  });

  it("refuses an expired certificate issued for another name", () => {
    expect(expiredTlsVerdict({
      authorized: false, authorizationError: "CERT_HAS_EXPIRED", host: HOST, cert: cert(EXPIRED_AT, "DNS:example.com"), now,
    })).toBe("certificado de otro nombre");
  });

  it("stops tolerating it once the grace window is over", () => {
    const later = new Date("2027-03-25T00:00:00Z");
    expect(expiredTlsVerdict({ authorized: false, authorizationError: "CERT_HAS_EXPIRED", host: HOST, cert: cert(EXPIRED_AT), now: later }))
      .toBe("certificado vencido hace más de 120 días");
  });
});
