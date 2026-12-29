// The language of an answer. Every tool answers in Spanish and so do the instructions: told only to
// "answer in the visitor's language", the model answered questions in English in Spanish. Naming
// the language is what works, so the few languages the site's visitors write in are told apart by
// their commonest words; a question that is not clear about it gets the general rule.

/**
 * A Spanish word that another language shares counts for Spanish only ("me", "a", "do", "no", "una"):
 * most visitors write in Spanish, and «¿me conviene cambiar a dólares?» was taken for English.
 */
const SPANISH = new Set(
  (
    'a al algo algún alguna autos barata barato baratos busca buscando busco buen buena ' +
    'comprar con conviene cual cuales cuando cuanto cuantos cuál cuáles cuándo cuánto cuántos dame de ' +
    'decime del desde di do donde dónde dólares e el en entre era es esa ese eso esta este está están ' +
    'estoy gracias hasta hay hola la las le les lo los me mejor menos mi mis mostrame muy más necesito ' +
    'no nos o otra otro otros para pasame pero peso pesos poco podés por precio puede puedo que ' +
    'quiero qué sale se si sin sobre son su sí también tengo tenés tienen tiene un una uno unos vale venta y ya ' +
    'yo cómo como'
  ).split(' ')
)
/** Words of one language that Spanish does not have. */
const FOREIGN: Record<string, string> = {
  English:
    'the and is are what which how where when does can i my you your it for with under between need want looking find show give tell cheap cheapest best better to of please an any much many should would than that this there house houses apartment apartments flat car cars rent buy sell price from around about now english thanks hello or have',
  Portuguese:
    'não você quero preciso procuro um uma com até quanto onde qual são mais meu minha tem obrigado obrigada é em da na os as ao à pelo pela posso olá aluguel alugar quartos quarto mostre venda carro carros melhor dinheiro quais hoje estudar',
  French:
    'des et est je cherche avec pour jusqu combien où quel quelle quels moi mon ma vous dans du au moins sont bonjour puis voiture appartement acheter louer à une prix meilleur merci chambres maison',
  German:
    'der die das und ist ein eine einen ich suche mit für bis wie wo mein bitte unter nicht kann zu wohnung kaufen mieten zimmer auto günstig danke beste kostet',
  Italian:
    'il gli è cerco fino dove quale sono più mio mia per vorrei che ciao affitto comprare della nel macchina prezzo migliore grazie camere costa famiglia',
}
const LANGUAGES = [
  { name: 'Spanish', words: SPANISH },
  ...Object.entries(FOREIGN).map(([name, words]) => ({ name, words: new Set(words.split(' ')) })),
]

/** The language a question is written in, or null when its words do not settle it. */
export function questionLanguage(text: string): string | null {
  const question = text.slice(0, 2_000).replace(/https?:\/\/\S+/gi, ' ')
  // Only Spanish opens a question.
  if (/[¿¡]/.test(question)) return 'Spanish'
  // Each word once: a name repeated ("Die Die Die") is not more evidence.
  const words = [...new Set(question.toLowerCase().match(/\p{L}+/gu))]
  const [first, second] = LANGUAGES.map(({ name, words: known }) => ({
    name,
    score: words.filter(word => known.has(word)).length,
  })).sort((a, b) => b.score - a.score)
  if (!first || !second || first.score < 2 || first.score < second.score * 1.5) return null
  return first.name
}

/** Goes last of all the instructions, closest to the answer. */
export function languageRule(question: string, before: readonly string[] = []): string {
  // «and in Pocitos?» says little by itself: the conversation it follows does.
  const language = [question, ...[...before].reverse()].map(questionLanguage).find(Boolean)
  if (!language)
    return 'LANGUAGE: write the whole answer, link titles included, in the language of the last question (Spanish if it is not clear). The tools answer in Spanish: translate what you quote.'
  if (language === 'Spanish')
    return 'La última pregunta está en español: respondé en español rioplatense.'
  return `The last question is written in ${language}. Write the whole answer in ${language}, link titles included; translate what the tools say in Spanish.`
}
