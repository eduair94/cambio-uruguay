// Qué buscar en Reddit de un modelo y qué comentario puede ser de alguien que lo tuvo. Módulo puro: la red
// entra por classes/reddit.ts desde ./refresh.ts.
import crypto from "crypto";
import { wordText } from "../autos/normalize";
import { needsBrand, type NamedModel } from "../autos/catalog/match";
import type { RedditCommentRaw, RedditPostRaw } from "../reddit";
import type { PublicCarReviewCountry } from "../autos/publicTypes";

export interface ReviewModel extends NamedModel {
  marketSlug: string;
  brand: string;
  model: string;
  /** Todas las formas de nombrar a su marca («volkswagen», «vw»). */
  brandNames: string[];
}

/** Lo que espera al clasificador. `text` y `title` se borran al clasificarlo. */
export interface ReviewCandidate {
  id: string;
  postId: string;
  sub: string;
  country: PublicCarReviewCountry;
  person: string;
  title: string;
  text: string;
  /** El modelo por el que se leyó el hilo: ordena la cola, no decide de qué auto habla. */
  marketSlug: string;
  /** Cuándo se escribió. */
  at: string;
  /** Cuándo se leyó: sin clasificar, no espera para siempre. */
  foundAt: string;
}

export const HARVEST_POLICY = {
  /** Hilos que se leen por modelo y comunidad. */
  threadsPerSub: 5,
  minComments: 3,
  minText: 40,
  maxText: 1_200,
  /** Comentarios por modelo que pasan al clasificador, los que nombran al modelo primero. */
  maxPerModel: 90,
};

/**
 * Alguien que habla de un auto propio, en español o en portugués. Es un filtro para no pagar la lectura
 * de miles de chistes, no un veredicto: si tuvo el auto y qué opina lo decide el clasificador.
 */
const OWNER_VOICE = new RegExp(
  "(?<![a-z])(?:" +
    [
      "(?:yo |ya |lo |la |uno |una )?(?:tengo|tuve|tenia|tuvimos|tenemos|teniamos)",
      "(?:me |lo |la |nos )?(?:compre|compramos|vendi|vendimos|cambie|saque|estrene)",
      "llevo (?:\\d|un|una|casi|mas)",
      "hace (?:\\d+|un|una|dos|tres|casi|mas de)[a-z ]{0,12}(?:ano|mes|km)",
      "mi (?:auto|coche|viejo|vieja|viejos|senora|esposa|mujer|marido|novia|novio|hermano|hermana|papa|mama|padre|madre|tio|suegro|suegra|cunado)",
      "(?:eu )?(?:tenho|tive|tinha|temos|tivemos|comprei|compramos|vendi|troquei|peguei)",
      "(?:o |a )?(?:meu|minha)",
      "sou dono|fui dono|soy dueno|fui dueno|proprietario|propietario",
    ].join("|") +
    ")(?![a-z])",
);

const BOTS = /^(?:automoderator|\[deleted\]|\[removed\])$|bot$/i;
const GONE = /^\[(?:deleted|removed)\]$/;

/** El texto en palabras sueltas: «…el Kwid.» también nombra al Kwid. */
export const spoken = (text: string): string => wordText(text.replace(/\.(?!\d)/g, " "));

export const namesModel = (text: string, model: ReviewModel): boolean => {
  const words = spoken(text);
  const branded = model.brandNames.some(name => words.includes(` ${name} `));
  return model.names.some(name => words.includes(` ${name} `) && (branded || !needsBrand(name) || /\d/.test(name)));
};

/** «renault kwid»: la búsqueda de Reddit no entiende comillas ni acentos. */
export const searchQuery = (model: ReviewModel): string => wordText(`${model.brand} ${model.model}`).trim();

/** Los hilos que tratan del modelo: lo nombran en el título y alguien contestó. Los más conversados primero. */
export function pickThreads(posts: readonly RedditPostRaw[], model: ReviewModel, known: ReadonlyMap<string, number>): RedditPostRaw[] {
  return posts
    .filter(post => post.numComments >= HARVEST_POLICY.minComments && !post.over18 && !post.removedBy && namesModel(post.title, model))
    // Un hilo ya leído se vuelve a leer sólo si creció.
    .filter(post => post.numComments > (known.get(post.id) ?? -1) + (known.has(post.id) ? 10 : 0))
    .sort((a, b) => b.numComments - a.numComments || a.id.localeCompare(b.id))
    .slice(0, HARVEST_POLICY.threadsPerSub);
}

/** La misma persona da siempre la misma huella; la huella no dice quién es. */
export function personKey(author: string, secret: string): string {
  const key = crypto.createHmac("sha256", secret).update("car-reviews-person").digest();
  return crypto.createHmac("sha256", key).update(author.toLowerCase()).digest("hex").slice(0, 32);
}

const plain = (text: string): string =>
  text.replace(/^>.*$/gm, " ").replace(/https?:\/\/\S+/g, " ").replace(/&gt;.*$/gm, " ").replace(/\s+/g, " ").trim();

/** Los comentarios de un hilo (y su propio texto) que puede haber escrito un dueño. */
export function ownerCandidates(
  post: RedditPostRaw,
  comments: readonly RedditCommentRaw[],
  model: ReviewModel,
  context: { country: PublicCarReviewCountry; secret: string; known: ReadonlySet<string>; foundAt: string },
): ReviewCandidate[] {
  const written = [
    { id: `t3_${post.id}`, author: post.author, body: post.selftext, createdUtc: post.createdUtc },
    ...comments.map(comment => ({ id: `t1_${comment.id}`, author: comment.author, body: comment.body, createdUtc: comment.createdUtc })),
  ];
  return written.flatMap(({ id, author, body, createdUtc }) => {
    if (context.known.has(id) || !author || BOTS.test(author) || GONE.test(body.trim())) return [];
    const text = plain(body).slice(0, HARVEST_POLICY.maxText);
    if (text.length < HARVEST_POLICY.minText || !OWNER_VOICE.test(spoken(text))) return [];
    return [{
      id, postId: post.id, sub: post.sub, country: context.country, person: personKey(author, context.secret),
      title: plain(post.title).slice(0, 200), text, marketSlug: model.marketSlug,
      at: new Date(createdUtc * 1000).toISOString(), foundAt: context.foundAt,
    }];
  });
}

/** El tope por modelo: primero los que lo nombran, después los de acá, después los más largos, que cuentan algo. */
export const capCandidates = (rows: readonly ReviewCandidate[], model: ReviewModel): ReviewCandidate[] =>
  [...rows]
    .map(row => ({ row, named: namesModel(row.text, model) ? 1 : 0 }))
    .sort((a, b) => b.named - a.named || Number(b.row.country === "uy") - Number(a.row.country === "uy") || b.row.text.length - a.row.text.length || a.row.id.localeCompare(b.row.id))
    .slice(0, HARVEST_POLICY.maxPerModel)
    .map(({ row }) => row);
