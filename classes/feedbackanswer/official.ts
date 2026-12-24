// Where an answer that is not on the site may come from: the State, the public companies and the banks,
// each one speaking about itself. Anything else (a directory, a newspaper, a forum) is a lead for a
// person, not something to send by mail with the site's name on it.
export const OFFICIAL_DOMAINS = [
  "gub.uy",
  "edu.uy",
  "brou.com.uy",
  "bhu.com.uy",
  "bse.com.uy",
  "ute.com.uy",
  "antel.com.uy",
  "ose.com.uy",
  "ancap.com.uy",
  "correo.com.uy",
  "itau.com.uy",
  "santander.com.uy",
  "bbva.com.uy",
  "scotiabank.com.uy",
  "hsbc.com.uy",
  "heritage.com.uy",
  "oca.com.uy",
  "abitab.com.uy",
  "redpagos.com.uy",
  "prex.com.uy",
] as const;

export function isOfficial(raw: string): boolean {
  try {
    const url = new URL(raw);
    return /^https?:$/.test(url.protocol) && OFFICIAL_DOMAINS.some(domain => url.hostname === domain || url.hostname.endsWith(`.${domain}`));
  } catch {
    return false;
  }
}
