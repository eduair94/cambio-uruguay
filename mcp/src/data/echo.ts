// What the site did with the parameters: many routes answer with the `query` they understood, and drop in
// silence a value they do not know ("Maldonaldo" answers for Montevideo).
//
// PURE module, without imports: the app's tests read it.

/** "Cerro Largo", "cerro-largo" and "CERRO LARGO" are the same; so are "35.000" and 35000. */
export const plain = (value: unknown): string =>
  String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

/** Names of the parameters whose value is not in the `query` of the answer. None when it has no `query`. */
export function unreadParams(sent: Readonly<Record<string, unknown>>, query: unknown): string[] {
  if (!query || typeof query !== "object" || Array.isArray(query)) return [];
  const understood = new Set<string>();
  const add = (value: unknown): void => {
    if (value && typeof value === "object") Object.values(value).forEach(add);
    else understood.add(value === true ? "1" : plain(value));
  };
  add(query);
  return Object.keys(sent).filter((name) => String(sent[name]).split(",").some((part) => part.trim() && !understood.has(plain(part))));
}
