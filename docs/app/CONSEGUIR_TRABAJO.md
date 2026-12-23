# Conseguir trabajo

Seis páginas para quien busca trabajo y no recibe respuesta. Nacieron de un hilo de r/uruguay del
23/12/2026: una persona a punto de quedarse sin casa que repartió 88 currículums en mano y recibió un
contacto.

| Página | Qué hace | Contenido |
|---|---|---|
| `/conseguir-trabajo-uruguay` | Portada: plan según urgencia, zona, edad y caso; mensajes listos; «¿es confiable?»; seguimiento | `utils/jobPlan.ts`, `utils/jobSearchPage.ts`, `utils/jobTracker.ts` |
| `/llamados-publicos-uruguay` | Llamados abiertos de Uruguay Concursa, por estudios que piden | job `currency-llamados`, `utils/publicCalls.ts` |
| `/donde-dejar-el-curriculum-uruguay` | Página de empleo oficial de cada empresa | `utils/jobEmployersData.ts` |
| `/hacer-curriculum-uruguay` | Armador de currículum que baja un PDF | `utils/cvBuilder.ts`, `utils/pdfDocument.ts` |
| `/programas-de-empleo-uruguay` | Programas y cursos con su estado, y el subsidio de la Ley 20.506 | `utils/jobProgrammes.ts`, `utils/hiringSubsidy.ts` |
| `/ayuda-si-te-quedas-sin-techo-uruguay` | A quién llamar y a dónde ir hoy | `utils/shelterHelp.ts` |

## Reglas de contenido

- **Tono.** Nombres, enlaces y qué hacer hoy. Sin estadísticas como respuesta, sin «reinventate», sin
  prometer plazos. No se cita ni se identifica a nadie de un foro.
- **No se republican avisos de portales privados.** Sólo llamados del Estado.
- **La página de emergencia no lleva anuncios ni botón de compartir** (`utils/ads.ts`). Sus teléfonos se
  publican sólo si están en una página oficial vigente. No existe un WhatsApp oficial de crisis: no se
  pone ninguno.
- **Privacidad.** El currículum (`cu_cv`) y el seguimiento (`cu_job_tracker`) viven en el navegador. El plan
  y la calculadora del subsidio no guardan nada. Clarity no graba la portada, el armador ni la página de
  emergencia (`utils/clarityPolicy.ts`).
- Correos de empresas: sólo los que la empresa publica para recibir currículums.

## `currency-llamados`

`sync_llamados.ts` → `classes/llamados/`, 09:49 y 19:49 UTC. Lee los llamados abiertos de Uruguay Concursa,
separa los docentes (se cuentan, no se listan) y guarda uno por documento en la APP DB (`publiccalls`, más
`publiccallmetas`). Lo que el portal no da como dato —estudios, experiencia, edad, sueldo, sorteo— lo lee
Claude del texto (`classes/llm.ts`) y **sólo se acepta si la frase citada está en el llamado**; por eso cada
dato de la ficha se muestra con su cita. Una lectura se guarda apenas llega y no se repite mientras el
texto no cambie. `null` significa «el portal no lo dice», nunca «no lo piden».

- `--dry-run [--ai] --json=<archivo>` no escribe; el app lee ese archivo en dev con `LLAMADOS_PREVIEW_FILE`.
- La API (`/api/llamados`, `/api/llamados/<id>`) nunca devuelve uno cerrado: si el job se detiene, la lista
  se achica sola y al vaciarse la página lo dice.
- Los términos se escriben de los dos lados; `tests/llamados/parity.test.ts` los compara.

## Mantenimiento

- **Programas:** el estado («Abierto hasta…», «Cerró el…») sale de `windows`. Al anunciarse una edición se
  agrega su período; no se escribe el estado a mano. Fechas a mirar: Acredita EMB (diciembre a marzo), UTU
  (febrero), Uruguay Impulsa (cerca de junio), Yo Estudio y Trabajo (noviembre). Montos en BPC: cambian en
  enero.
- **Subsidio:** porcentajes y plazos de los artículos 16 a 27 del Decreto 276/026, con un caso de test por
  artículo.
- **Empleadores:** la página de cada uno se abrió el día de `EMPLOYERS_VERIFIED_AT`. Uno cuya página
  desaparece se quita.
- `utils/pdfDocument.ts` escribe PDF sin dependencias (Helvetica estándar, WinAnsi). Sirve para cualquier
  documento de una columna.
