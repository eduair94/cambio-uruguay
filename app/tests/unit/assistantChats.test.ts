import { describe, expect, it } from 'vitest'
import {
  INTERRUPTED,
  MAX_CHAT_BYTES,
  MAX_TURNS,
  TRACED_TURNS,
  blankChat,
  fitChat,
  isChatId,
  jsonBytes,
  mergeChats,
  newChatId,
  readChat,
  readTrace,
  sameChat,
  titleFrom,
  toStored,
  type AssistantChat,
  type ChatTurn,
} from '../../utils/assistantChats'

const NOW = 1_700_000_000_000
const CARD = {
  id: 'a',
  vertical: 'auto',
  title: 'Citroën C3',
  price: 'US$ 9.800',
  facts: ['2015'],
  badges: [],
  url: 'https://cambio-uruguay.com/autos-usados-uruguay/a',
  mentioned: true,
}
const CARDS = { kind: 'cards', vertical: 'auto', title: 'Autos', cards: [CARD] }
const TRACE = [
  {
    role: 'assistant',
    content: null,
    tool_calls: [
      { id: 'c1', type: 'function', function: { name: 'search_used_cars', arguments: '{}' } },
    ],
  },
  { role: 'tool', tool_call_id: 'c1', content: '3 autos' },
  { role: 'assistant', content: 'Hay tres.' },
]
const turn = (n: number, extra: Partial<ChatTurn> = {}): ChatTurn => ({
  id: `turn-000${n}`,
  question: `Pregunta ${n}`,
  askedAt: NOW - 1000 * (100 - n),
  at: NOW - 1000 * (100 - n) + 500,
  answer: { text: `Respuesta ${n}`, at: NOW - 1000 * (100 - n) + 500, model: 'puter:x' },
  ...extra,
})
const chat = (turns: ChatTurn[], extra: Partial<AssistantChat> = {}): AssistantChat => ({
  ...blankChat(NOW - 200_000, 'chat-0001'),
  title: 'Pregunta 1',
  updatedAt: Math.max(...turns.map(t => t.at)),
  turns,
  ...extra,
})

describe('el título', () => {
  it('es la primera pregunta, en una línea y cortada en una palabra', () => {
    expect(titleFrom('  Alquiler\n en   Cordón ')).toBe('Alquiler en Cordón')
    const long = titleFrom(
      'Buscar auto Citroën con presupuesto de diez mil dólares y pocos kilómetros'
    )
    expect(long).toBe('Buscar auto Citroën con presupuesto de diez mil dólares y…')
    expect(titleFrom('x'.repeat(90))).toHaveLength(61)
  })
})

describe('leer una conversación guardada', () => {
  it('conserva preguntas, respuestas, tarjetas y lo que leyó el modelo', () => {
    const stored = chat([
      turn(1, {
        answer: {
          text: 'Hay tres.',
          at: NOW,
          model: 'puter:x',
          blocks: [CARDS] as never,
          families: ['autos'],
          followUps: ['¿Y diésel?'],
          trace: TRACE as never,
        },
      }),
    ])
    expect(readChat(JSON.parse(JSON.stringify(stored)), NOW)).toEqual(stored)
  })

  it('lo que no es una conversación no rompe nada: es null', () => {
    for (const raw of [null, 'x', [], {}, { v: 2, id: 'chat-0001', turns: [] }, { v: 1, id: 'x' }])
      expect(readChat(raw, NOW)).toBeNull()
    expect(readChat({ ...chat([turn(1)]), id: { $ne: '' } }, NOW)).toBeNull()
    expect(readChat({ ...chat([turn(1)]), turns: 'x' }, NOW)).toBeNull()
  })

  it('una pregunta que quedó sin respuesta vuelve marcada, nunca esperando', () => {
    const { answer: _, ...open } = turn(1)
    expect(readChat(chat([open]), NOW)!.turns[0]).toMatchObject({
      question: 'Pregunta 1',
      unanswered: INTERRUPTED,
    })
  })

  it('un bloque dañado se saltea y el resto se dibuja', () => {
    const blocks = [
      { kind: 'cards' },
      { kind: 'otra-cosa', cards: [CARD] },
      { kind: 'cards', vertical: 'auto', title: 'x', cards: [{ title: 'Sin listas' }, null] },
      'x',
    ]
    const raw = chat([turn(1, { answer: { text: 'x', at: NOW, model: '', blocks } as never })])
    expect(readChat(raw, NOW)!.turns[0]!.answer!.blocks).toEqual([
      {
        kind: 'cards',
        vertical: 'auto',
        title: 'x',
        cards: [{ title: 'Sin listas', facts: [], badges: [] }],
      },
    ])
  })

  it('no deja pasar un enlace que ejecute código ni un campo con nombre de operador', () => {
    const card = { ...CARD, url: 'javascript:alert(1)', image: 'data:x', $where: '1', 'a.b': 1 }
    const raw = chat([
      turn(1, {
        answer: { text: 'x', at: NOW, model: '', blocks: [{ ...CARDS, cards: [card] }] } as never,
      }),
    ])
    const [read] = (readChat(raw, NOW)!.turns[0]!.answer!.blocks![0] as { cards: object[] }).cards
    expect(Object.keys(read!).sort()).toEqual(
      ['badges', 'facts', 'id', 'mentioned', 'price', 'title', 'vertical'].sort()
    )
  })

  it('un reloj adelantado no deja la conversación arriba de todo por años', () => {
    const far = readChat({ ...chat([turn(1)]), updatedAt: NOW * 2 }, NOW)!
    expect(far.updatedAt).toBeLessThan(NOW + 3_600_000)
  })

  it('una traza incompleta se descarta: el proveedor contesta 400 a una llamada sin resultado', () => {
    expect(readTrace(TRACE)).toHaveLength(3)
    expect(readTrace(TRACE.slice(0, 1))).toBeUndefined()
    expect(readTrace(TRACE.slice(1))).toBeUndefined()
    expect(readTrace([TRACE[0], { ...TRACE[1], tool_call_id: 'otra' }])).toBeUndefined()
    expect(readTrace([])).toBeUndefined()
  })

  it('las firmas de pensamiento no se guardan', () => {
    const signed = JSON.parse(JSON.stringify(TRACE))
    signed[0].tool_calls[0].extra_content = { google: { thought_signature: 'firma' } }
    const stored = toStored(
      chat([turn(1, { answer: { text: 'x', at: NOW, model: 'gemini:x', trace: signed } })]),
      NOW
    )
    expect(JSON.stringify(stored)).not.toContain('firma')
    expect(stored!.turns[0]!.answer!.trace).toHaveLength(3)
  })
})

describe('el tamaño', () => {
  const heavy = (n: number) =>
    turn(n, {
      answer: {
        text: `Respuesta ${n}`,
        at: NOW,
        model: 'x',
        blocks: [{ ...CARDS, title: 'x'.repeat(30_000) }] as never,
        trace: [{ role: 'assistant', content: 'y'.repeat(30_000) }],
      },
    })

  it('entra en el límite perdiendo primero lo que nadie ve, y nunca el texto', () => {
    const fitted = fitChat(chat(Array.from({ length: 9 }, (_, i) => heavy(i + 1))), 150_000)
    expect(jsonBytes(fitted)).toBeLessThanOrEqual(150_000)
    expect(fitted.turns.map(t => t.question)).toHaveLength(9)
    expect(fitted.turns.at(-1)!.answer!.blocks).toBeDefined()
    expect(fitted.turns[0]!.answer!.blocks).toBeUndefined()
  })

  it('los turnos viejos dejan de cargar las búsquedas crudas aunque sobre lugar', () => {
    const fitted = fitChat(chat(Array.from({ length: 9 }, (_, i) => heavy(i + 1))), 10_000_000)
    expect(fitted.turns.filter(t => t.answer!.trace)).toHaveLength(TRACED_TURNS)
    expect(fitted.turns.every(t => t.answer!.blocks)).toBe(true)
  })

  it('una conversación desmedida suelta sus primeros turnos', () => {
    const many = Array.from({ length: MAX_TURNS + 50 }, (_, i) =>
      turn(i, { id: `turn-${10_000 + i}`, askedAt: NOW + i, question: 'ñ'.repeat(4_000) })
    )
    const read = readChat(chat(many), NOW)!
    expect(read.turns.length).toBeLessThanOrEqual(MAX_TURNS)
    expect(jsonBytes(read)).toBeLessThanOrEqual(MAX_CHAT_BYTES)
    expect(read.turns.at(-1)!.id).toBe(many.at(-1)!.id)
  })
})

describe('dos copias de la misma conversación', () => {
  const one = turn(1)
  const two = turn(2)
  const three = turn(3)

  it('se juntan turno por turno, en cualquier orden', () => {
    const a = chat([one, two])
    const b = chat([one, three])
    for (const merged of [mergeChats(a, b), mergeChats(b, a)]) {
      expect(merged.turns.map(t => t.id)).toEqual([one.id, two.id, three.id])
      expect(merged.updatedAt).toBe(three.at)
    }
  })

  it('de un mismo turno queda la versión más nueva', () => {
    const { answer: _, ...cut } = { ...one, unanswered: INTERRUPTED, at: one.askedAt }
    expect(mergeChats(chat([cut]), chat([one])).turns).toEqual([one])
    expect(mergeChats(chat([one]), chat([cut])).turns).toEqual([one])
  })

  it('manda el último nombre que le pusieron, no el automático', () => {
    const named = chat([one], { title: 'Mi auto', renamedAt: NOW - 50 })
    expect(mergeChats(chat([one, two]), named).title).toBe('Mi auto')
    expect(mergeChats(named, chat([one, two])).title).toBe('Mi auto')
    const later = chat([one], { title: 'El auto', renamedAt: NOW - 10 })
    expect(mergeChats(later, named).title).toBe('El auto')
  })

  it('juntar dos copias iguales no cambia nada', () => {
    const a = chat([one, two])
    expect(sameChat(mergeChats(a, a), a)).toBe(true)
    expect(sameChat(a, chat([one, three]))).toBe(false)
  })
})

it('los identificadores que genera son válidos, y un objeto o una ruta no', () => {
  expect(isChatId(newChatId())).toBe(true)
  for (const bad of ['', 'corto', '../../etc/passwd', 'a'.repeat(65), { $gt: '' }, null])
    expect(isChatId(bad)).toBe(false)
})

describe('las imágenes que nombra una conversación', () => {
  const read = (turn: object) =>
    readChat(
      { ...blankChat(NOW), turns: [{ id: 'turno-0001', askedAt: NOW, at: NOW, ...turn }] },
      NOW
    )?.turns[0]
  const image = (n: number) => ({ id: `imagen-${n}`, width: 800, height: 600 })

  it('una pregunta puede ser sólo una imagen, y una sin nada no es una pregunta', () => {
    expect(read({ question: '', images: [image(1)] })!.images).toEqual([image(1)])
    expect(read({ question: '', images: [] })).toBeUndefined()
    expect(read({ question: '', images: [{ id: '../x' }] })).toBeUndefined()
  })

  it('se queda con el id y las medidas, tres como mucho', () => {
    const images = [
      { ...image(1), data: 'data:image/svg+xml,<svg onload=alert(1)>' },
      { id: 'imagen-2', width: 'ancho', height: -5 },
      ...[1, 3, 4, 5].map(image),
    ]
    expect(read({ question: '¿Y éste?', images })!.images).toEqual([
      image(1),
      { id: 'imagen-2', width: 1, height: 1 },
      image(3),
    ])
  })
})
