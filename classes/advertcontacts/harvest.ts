import { facebookTitleContacts } from "./extract";
import { saveAdvertContacts } from "./store";

/**
 * What a retail harvest does with the phones in its Marketplace titles, before the directory rows
 * are written without them. Never throws: a directory does not depend on its contacts.
 */
export async function recordTitleContacts(
  listings: Parameters<typeof facebookTitleContacts>[0],
  tag: string
): Promise<void> {
  try {
    const saved = await saveAdvertContacts(facebookTitleContacts(listings));
    if (saved) console.log(`[${tag}] contactos de vendedores guardados: ${saved}`);
  } catch (error) {
    console.error(`[${tag}] no se pudieron guardar los contactos de los títulos`, error);
  }
}
