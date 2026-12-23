# Del feed de LinkedIn a notas de actualidad: diseño

Pedido del dueño, 22/12/2026: guardar lo que pasa por su LinkedIn, usarlo para descubrir temas que le
tocan el bolsillo o el trabajo a la gente en Uruguay, cruzar cada dato con otras fuentes y publicar una
página clara y rápida. Con una tarea programada en la OMEN 15 y una forma ágil de publicar. Además:
un MCP para investigar con el buscador de LinkedIn, alimentar el directorio de proyectos uruguayos y
conectar con la herramienta de brechas de checkleaked.cc. Objetivo: más tráfico con contenido útil.

## Piezas

1. **Archivo de LinkedIn.** `li.mjs` (mini PC) ya lee el feed y el buscador varias veces por día para la
   tarea de comentarios. Cada post leído se guarda en `posts.jsonl`. No agrega ni una carga de página.
2. **MCP `linkedin`** (local, no se publica): buscar en el archivo, y buscar o leer el feed en vivo por
   `li.mjs`, con sus mismos topes. Sólo lectura: no escribe, no abre perfiles, no busca personas.
3. **`/actualidad` y `/actualidad/<slug>`**: notas guardadas como datos y publicadas por API.
4. **Tarea diaria en la OMEN 15**: elige el tema, investiga, publica 0 a 2 notas, corrige las vigentes,
   suma proyectos a `/apps-hechas-en-uruguay` y mejora páginas existentes por PR.
5. **CheckLeaked**: las notas del tema `seguridad` salen por `GET /api/actualidad?tema=seguridad`, con
   sus fuentes. El radar de brechas las puede leer como un titular más de Uruguay.

LinkedIn es una **pista, nunca una fuente**: el post dice de qué se habla; los datos salen de la fuente
original. El validador rechaza una nota que cite una red social.

## Cómo publicar: enfoques

| Enfoque | A favor | En contra |
|---|---|---|
| **A. Nota como datos + API (elegido)** | En línea en segundos, sin compilar. El marco, el SEO y el diseño son los del kit. Una corrección es otra llamada | Hay que validar en el servidor lo que antes validaba un test |
| B. Una página `.vue` por nota y PR | Todos los tests del repo | 15 a 25 minutos por nota y un build entero. Una noticia no espera. El repo se llena de páginas que vencen |
| C. Sumarlas a `/blog` | Ya existe | Es texto corrido en Markdown, un post automático por día sobre el dólar: sin fuentes por dato, sin calculadora, sin control de calidad |

La B sigue siendo el camino de una **guía** (contenido que no vence).

## La nota

- Bloques tipados: texto, lista, pasos, tabla, aviso, cifras y **calculadora de impacto** («cuánto más
  pagás por mes y por año»). El texto en línea admite sólo negrita y enlaces; nunca HTML.
- Obligatorio: una sección `como-te-afecta`, dos medios distintos y al menos una fuente oficial (o tres
  medios), cada fuente con el día en que se leyó, y la revisión hecha en los últimos tres días.
- `developing` marca un tema en curso. Cada cambio de fondo deja una línea fechada en «Qué cambió».
- Una nota retirada contesta 410 y sale de las listas, el sitemap y los feeds.

## Publicación

`POST /api/actualidad/publish`, con un token derivado del token de administración que sólo sirve para
eso (como el colector de TikTok). Con un token malo contesta 404. `dryRun` devuelve los errores sin
escribir. Tope del servidor: tres notas nuevas por día, para que esto nunca sea una fábrica de páginas.
Guarda las diez versiones anteriores.

El comando `node scripts/actualidad/nota.mjs` revisa además lo que el servidor no puede: que cada enlace
interno exista y que cada fuente conteste.

## Distribución

Sitemap, menú, `/feeds/actualidad.xml` y, si la nota trae `tweet`, la cuenta de X por el applet que ya
existe. El LinkedIn del dueño no recibe nada automático: ya tiene su publicación diaria.

## Qué no hace

No copia textos de LinkedIn ni nombra a quien los escribió, no publica rumores, no afirma que hubo robo
de datos si nadie lo confirmó, y no supera los topes de lectura de LinkedIn.

## Cómo se mide

Por familia en Search Console, GA4 y el libro de cambios (`/actualidad/*`), a los 28 días. Si a los 56
días la familia no tiene impresiones, se baja la frecuencia antes de sumar notas.
