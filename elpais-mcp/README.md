# elpais-mcp (privado)

MCP stdio, sólo lectura y sin dependencias para buscar y leer El País de Uruguay, incluidas las notas
premium de la suscripción del dueño. Diseño: [`docs/superpowers/specs/2026-12-23-elpais-mcp-design.md`](../docs/superpowers/specs/2026-12-23-elpais-mcp-design.md).

**Privado a propósito.** Corre en las máquinas del dueño y nunca se despliega ni se publica. Usa la sesión
ya iniciada en el Chrome compartido de la OMEN 15: el paquete no guarda usuario, contraseña, cookies,
consultas, URLs leídas ni cuerpos de artículos. El login lo hace el dueño; si El País pide sesión o
verificación, avisarle y no reintentar ni entrar por otra vía.

## Herramientas y límites

| Herramienta | Qué devuelve | Tope |
|---|---|---|
| `elpais_latest` | Las últimas 20 notas del RSS público | Sin consumo |
| `elpais_search` | Hasta 20 titulares y enlaces de una búsqueda | 10 por día de Montevideo |
| `elpais_read` | Metadatos, marca premium y cuerpo de una nota | 30 por día de Montevideo |
| `elpais_status` | Contadores del día | Sin consumo |

Los contadores se comparten por archivo local (`.data/usage.json`, gitignored). Una operación fallida por
login no se reintenta automáticamente. Cada búsqueda o lectura abre una pestaña propia y la cierra también
si falla. El RSS no abre Chrome.

## Configuración

En esta PC el túnel existente ya apunta al Chrome de la OMEN 15 y no hace falta ninguna variable:

```bash
claude mcp add --scope local elpais -- node <repo>/elpais-mcp/index.mjs
```

En la OMEN 15 el mismo comando lleva el CDP local explícito:

```bash
claude mcp add --scope local elpais -e ELPAIS_CDP_URL=http://127.0.0.1:9222 -- node <repo>/elpais-mcp/index.mjs
```

- `ELPAIS_CDP_URL`: por defecto `http://127.0.0.1:19222`. No abrir otro túnel ni usar otro navegador.
- `ELPAIS_USAGE_FILE`: cambia el archivo de contadores, útil en pruebas.
- No hay `npm install`, build, API HTTP ni variables de cuenta.

## Pruebas y humo

```bash
npm test --prefix elpais-mcp
node elpais-mcp/smoke.mjs
node elpais-mcp/smoke.mjs elpais_latest '{}'
node elpais-mcp/smoke.mjs elpais_search '{"query":"dolar"}'
node elpais-mcp/smoke.mjs elpais_read '{"url":"https://www.elpais.com.uy/..."}'
node elpais-mcp/smoke.mjs elpais_status '{}'
```

## Filtro obligatorio antes de republicar

La IA que llama las herramientas aplica el filtro; el servidor no hace ninguna llamada paga a un modelo.

1. Sólo cambios concretos útiles para lectores uruguayos; opinión, columnas y trivialidades quedan fuera.
2. Cada hecho y cifra se contrasta con una fuente oficial o, cuando no existe, con otros medios. El País por
   sí solo nunca habilita una publicación y nunca cuenta como fuente oficial.
3. Escritura desde cero, titular y estructura propios. Nada de copiar párrafos, bajadas, citas extensas,
   galerías ni texto premium completo. «Cómo te afecta» y las cuentas son aporte propio.
4. El País se enlaza como fuente de prensa cuando corresponde; el lector no recibe el contenido del muro.
5. Si no se puede verificar, agrega poco o la síntesis sigue siendo reconocible del original, se descarta.
6. El newsletter no cambia: sólo titulares y enlaces públicos, sin consumir la suscripción.

La importación de inmuebles de El País es otro producto y otro permiso; este paquete no la modifica.
