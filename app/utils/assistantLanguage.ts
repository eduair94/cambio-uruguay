// The language of an answer. Every tool answers in Spanish and so do the instructions: told only to
// "answer in the visitor's language", the model answered questions in English in Spanish. Naming
// the language is what works, so the few languages the site's visitors write in are told apart by
// their commonest words; a question that is not clear about it gets the general rule.

/** Words of one language and not of the others here ("de", "que" and "para" tell nothing). */
const WORDS: Record<string, string> = {
  Spanish:
    'el los las un una y con hasta quiero necesito busco busca qué cuál cuánto cuántos dónde cómo está son por más muy mi pero hay tengo puedo sale conviene hola del al en es cual cuanto cuantos donde',
  English:
    'the and is are what which how where when do does can i my me you for with under need want looking best to of in please it a an any much should than that this',
  Portuguese:
    'não você quero preciso procuro um uma com até quanto onde qual são mais meu minha tem obrigado é em do da no na os as ao pelo posso olá aluguel',
  French:
    'le les des et est une je cherche avec pour jusqu combien où quel quelle moi mon ma vous dans du au moins sont bonjour puis',
  German:
    'der die das und ist ein eine ich suche mit für bis wie wo mein bitte unter nicht kann zu',
  Italian:
    'il gli di una e è cerco con fino quanto dove quale sono più mio mia per vorrei che ciao',
}
const LANGUAGES = Object.entries(WORDS).map(([name, words]) => ({
  name,
  words: new Set(words.split(' ')),
}))

/** The language a question is written in, or null when its words do not settle it. */
export function questionLanguage(text: string): string | null {
  const words =
    text
      .slice(0, 2_000)
      .replace(/https?:\/\/\S+/gi, ' ')
      .toLowerCase()
      .match(/\p{L}+/gu) ?? []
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
