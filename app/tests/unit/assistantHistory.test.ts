// Lo que el modelo lee de los turnos anteriores, con cualquiera de los dos proveedores.
import { describe, expect, it, vi } from 'vitest'
import type { ChatTurn } from '../../utils/assistantChats'
import {
  geminiTrace,
  modelHistory,
  staleNote,
  todayNote,
  toGemini,
} from '../../utils/assistantHistory'
import { imagesToResend } from '../../utils/assistantImages'
import { runChatTurn, type GeminiContent } from '../../utils/geminiChat'
import { PLACEHOLDER_SIGNATURE, runPuterTurn, type OpenAiMessage } from '../../utils/puterChat'

const NOW = Date.UTC(2026, 11, 22, 20)
const call = (id: string, signature?: string) => ({
  id,
  type: 'function' as const,
  function: { name: 'search_used_cars', arguments: '{"brand":"citroen"}' },
  ...(signature ? { extra_content: { google: { thought_signature: signature } } } : {}),
})
const TRACE: OpenAiMessage[] = [
  { role: 'assistant', content: null, tool_calls: [call('a', 'firma-real'), call('b')] },
  { role: 'tool', tool_call_id: 'a', content: 'tres autos' },
  { role: 'tool', tool_call_id: 'b', content: 'dos autos' },
  { role: 'assistant', content: 'Hay cinco Citroën.' },
]
const turn = (question: string, trace?: OpenAiMessage[], model = 'gemini:g3'): ChatTurn => ({
  id: `id-${question.length}-turn`,
  question,
  askedAt: NOW,
  at: NOW,
  answer: { text: 'Hay cinco Citroën.', at: NOW, model, ...(trace ? { trace } : {}) },
})

describe('historial para el modelo', () => {
  it('lleva la pregunta, las búsquedas con su resultado y la respuesta', () => {
    expect(modelHistory([turn('Autos', TRACE)], 'gemini:g3')).toEqual([
      { role: 'user', content: 'Autos' },
      ...TRACE,
    ])
  })

  it('saltea la pregunta que quedó sin respuesta', () => {
    const { answer: _, ...open } = turn('Colgada')
    const history = modelHistory([turn('Autos'), { ...open, unanswered: 'x' }], 'gemini:g3')
    expect(history.map(m => m.content)).toEqual(['Autos', 'Hay cinco Citroën.'])
  })

  it('otro modelo no recibe la firma del primero', () => {
    const text = (model: string) => JSON.stringify(modelHistory([turn('Autos', TRACE)], model))
    expect(text('gemini:g3')).toContain('firma-real')
    expect(text('puter:gpt-5-nano')).not.toContain('firma-real')
  })

  it('un turno que terminó en una búsqueda cierra con lo que leyó la persona', () => {
    const history = modelHistory([turn('Autos', TRACE.slice(0, 3))], 'gemini:g3')
    expect(history.at(-1)).toEqual({ role: 'assistant', content: 'Hay cinco Citroën.' })
  })

  it('no crece sin límite: lo viejo queda en pregunta y respuesta, y lo muy viejo afuera', () => {
    const big: OpenAiMessage[] = [
      TRACE[0]!,
      { role: 'tool', tool_call_id: 'a', content: 'x'.repeat(3_000) },
      { role: 'tool', tool_call_id: 'b', content: 'x' },
      TRACE[3]!,
    ]
    const turns = Array.from({ length: 60 }, (_, i) => turn(`Pregunta ${i}`, big))
    const history = modelHistory(turns, 'gemini:g3', new Map(), 12_000)
    expect(JSON.stringify(history).length).toBeLessThan(12_500)
    expect(history.filter(m => m.role === 'tool')).toHaveLength(4)
    const questions = history.filter(m => m.role === 'user').map(m => m.content)
    expect(questions.at(-1)).toBe('Pregunta 59')
    expect(questions.length).toBeGreaterThan(10)
    expect(questions).not.toContain('Pregunta 0')
    // Starts at a question: never at a result without its call.
    expect(history[0]!.role).toBe('user')
  })
})

describe('de un formato al otro', () => {
  const gemini: GeminiContent[] = [
    {
      role: 'model',
      parts: [
        { text: 'pensando', thought: true },
        {
          functionCall: { name: 'search_used_cars', args: { brand: 'citroen' } },
          thoughtSignature: 'firma-real',
        },
        { functionCall: { name: 'search_used_cars', args: { brand: 'fiat' } } },
      ],
    },
    {
      role: 'user',
      parts: [
        { functionResponse: { name: 'search_used_cars', response: { output: 'tres autos' } } },
        { functionResponse: { name: 'search_used_cars', response: { error: 'caído' } } },
      ],
    },
    { role: 'model', parts: [{ text: 'Hay tres.' }] },
  ]

  it('Gemini → guardado → Gemini conserva llamadas, resultados y firma', () => {
    const saved = geminiTrace([{ role: 'user', parts: [{ text: 'x' }] }, ...gemini], 1)
    expect(saved.map(m => m.role)).toEqual(['assistant', 'tool', 'tool', 'assistant'])
    expect(saved[2]!.content).toBe('Error: caído')
    const back = toGemini(saved)
    expect(back.map(c => c.role)).toEqual(['model', 'user', 'model'])
    expect(back[0]!.parts[0]).toEqual(gemini[0]!.parts[1])
    expect(back[1]!.parts).toHaveLength(2)
    expect(JSON.stringify(back)).not.toContain('pensando')
  })

  it('sin la firma, la primera llamada lleva el comodín que documenta Google', () => {
    const [model] = toGemini([{ ...TRACE[0]!, tool_calls: [call('a'), call('b')] }])
    expect(model!.parts.map(p => p.thoughtSignature)).toEqual([PLACEHOLDER_SIGNATURE, undefined])
  })
})

describe('una conversación empezada con un proveedor sigue con el otro', () => {
  const callTool = async () => ({ text: 'dos autos', isError: false })

  it('de Puter a la clave de Gemini', async () => {
    const fetchImpl = vi.fn(
      async (_url: unknown, _init?: RequestInit) =>
        new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Sí.' }] } }] }))
    )
    const history = toGemini(modelHistory([turn('Autos', TRACE, 'puter:x')], 'gemini:g3'))
    const result = await runChatTurn({
      fetch: fetchImpl as never,
      apiKey: 'x',
      models: ['g3'],
      history,
      userText: '¿Y el segundo?',
      systemInstruction: 's',
      declarations: [],
      callTool,
    })
    const { contents } = JSON.parse(String(fetchImpl.mock.calls[0]![1]!.body))
    expect(contents.map((c: GeminiContent) => c.role)).toEqual([
      'user',
      'model',
      'user',
      'model',
      'user',
    ])
    expect(JSON.stringify(contents)).toContain('tres autos')
    expect(geminiTrace(result.history, history.length + 1)).toEqual([
      { role: 'assistant', content: 'Sí.' },
    ])
  })

  it('de la clave de Gemini a Puter', async () => {
    const chat = vi.fn(async (_messages: OpenAiMessage[]) => ({
      message: { role: 'assistant' as const, content: 'Sí.' },
    }))
    const history = modelHistory([turn('Autos', TRACE)], 'puter:x')
    const result = await runPuterTurn({
      puter: { ai: { chat } } as never,
      models: ['x'],
      messages: history,
      userText: '¿Y el segundo?',
      system: 's',
      tools: [],
      callTool,
    })
    const sent = chat.mock.calls[0]![0]
    expect(sent.map(m => m.role)).toEqual([
      'system',
      'user',
      'assistant',
      'tool',
      'tool',
      'assistant',
      'user',
    ])
    expect(result.messages.slice(history.length + 2)).toEqual([
      { role: 'assistant', content: 'Sí.' },
    ])
  })
})

describe('lo que leyó hace rato ya no es de hoy', () => {
  it('avisa al modelo con la fecha, y calla en una conversación recién empezada', () => {
    const old = { ...turn('Autos', TRACE), at: NOW }
    expect(staleNote([old], NOW + 60_000)).toBe('')
    const note = staleNote([old], NOW + 86_400_000)
    expect(note).toContain('22 de diciembre de 2026')
    expect(note).toContain('volvé a buscar')
    expect(staleNote([], NOW)).toBe('')
  })
})

describe('la fecha de hoy', () => {
  it('nombra el día de la semana y la hora de Uruguay, no los del servidor', () => {
    // 01:30 UTC del martes 29 todavía es lunes 28 en Montevideo.
    const note = todayNote(Date.UTC(2026, 11, 29, 1, 30))
    expect(note).toMatch(/lunes,? 28 de diciembre de 2026/)
    expect(note).toMatch(/(?:22|10):30/)
  })
})

describe('las imágenes en el historial', () => {
  const image = (id: string) => ({ id, width: 10, height: 10 })
  const url = (id: string) => `data:image/webp;base64,${id}`
  const asked = (question: string, ...ids: string[]) => ({
    ...turn(question),
    images: ids.map(image),
  })

  it('van como partes del mensaje, y las que ya no están se cuentan', () => {
    const turns = [asked('¿Y éste?', 'uno', 'dos')]
    const [message] = modelHistory(turns, 'puter:x', new Map([['dos', url('dos')]]))
    expect(message!.content).toEqual([
      { type: 'text', text: expect.stringContaining('¿Y éste?\n\n[Acá había una imagen') },
      { type: 'image_url', image_url: { url: url('dos') } },
    ])
    expect(toGemini([message!])[0]!.parts[1]).toEqual({
      inlineData: { mimeType: 'image/webp', data: 'dos' },
    })
  })

  it('pesan por lo que cuestan, no por sus bytes', () => {
    const big = 'A'.repeat(400_000)
    const turns = [turn('Autos'), asked('¿Y éste?', 'uno')]
    const history = modelHistory(turns, 'puter:x', new Map([['uno', url(big)]]))
    expect(history.filter(message => message.role === 'user')).toHaveLength(2)
    const many = Array.from({ length: 30 }, (_, i) => asked(`Pregunta ${i}`, `imagen-${i}`))
    const all = new Map(many.flatMap(t => t.images.map(i => [i.id, url('A')] as const)))
    expect(modelHistory(many, 'puter:x', all).length).toBeLessThan(60)
  })

  it('con cada pregunta vuelven sólo las últimas', () => {
    const turns = [asked('A', 'a1', 'a2'), asked('B', 'b1'), asked('C', 'c1', 'c2')]
    expect(imagesToResend(turns, 0)).toEqual(['c2', 'c1', 'b1', 'a2'])
    expect(imagesToResend(turns, 3)).toEqual(['c2'])
    expect(imagesToResend([{ ...turns[0]!, answer: undefined }], 0)).toEqual([])
  })
})
