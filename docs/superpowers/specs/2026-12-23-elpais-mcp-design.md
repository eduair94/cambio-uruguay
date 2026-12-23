# El País premium como fuente de investigación y síntesis propia

Fecha: 2026-12-23. Estado: aprobado por el dueño.

## Intención

Usar la suscripción Full Digital + Club del dueño para buscar y leer también las notas premium de
El País de Uruguay. Las sesiones de IA podrán convertir una noticia relevante en una síntesis propia,
verificada y enlazada, para Cambio Uruguay y, mediante su API de actualidad, CheckLeaked u otras apps.

El beneficio buscado es acceder a información que hoy queda fuera del radar público. No se busca tener
un archivo del diario ni llenar páginas con noticias: una lectura que no aporta algo al lector se descarta.

## Decisiones de alcance

- MCP privado, sólo lectura y stdio, sin API pública ni dependencias, siguiendo el patrón del MCP de
  LinkedIn. Corre en las máquinas del dueño y nunca se despliega.
- Herramientas: `elpais_latest` (RSS público), `elpais_search`, `elpais_read` y `elpais_status`.
- La búsqueda y la lectura usan la sesión ya iniciada en el Chrome compartido de la OMEN 15. El MCP no
  guarda usuario, contraseña ni cookies y no intenta iniciar sesión, resolver muros ni reintentar cuando
  la cuenta pide verificación.
- Topes compartidos por día de Montevideo: 10 búsquedas y 30 lecturas. El RSS no consume ninguno.
  Una búsqueda o lectura rechazada por sesión no se reintenta automáticamente.
- Sólo URLs de `elpais.com.uy`; una lectura devuelve metadatos, si el texto es premium y el cuerpo al
  agente que lo pidió. No se persiste el cuerpo, se crea archivo del diario ni se expone por HTTP.
- La suscripción admite tres sesiones: se serializan las llamadas del MCP para no competir consigo mismo.

## Filtro editorial de IA antes de republicar

La IA que consume el MCP —no una llamada paga dentro del servidor— aplica este filtro antes de usar una
nota premium en una app:

1. Debe ser un cambio concreto y útil para lectores uruguayos; opinión, columnas y trivialidades quedan fuera.
2. Cada hecho y cifra se contrasta con una fuente oficial o, cuando no existe, con otros medios. La nota de
   El País por sí sola nunca habilita una publicación.
3. Se escribe desde cero, con titular y estructura propios. Nada de copiar párrafos, bajadas, citas extensas,
   galerías ni el texto premium completo. La explicación de «cómo te afecta» y las cuentas son aporte propio.
4. El País se enlaza como fuente de prensa cuando corresponde; el lector nunca recibe el contenido del muro.
5. Si el filtro no puede verificar, agrega poco o produce una síntesis reconocible del original, no se publica.
6. El newsletter no cambia: sólo titulares y enlaces obtenidos de fuentes públicas; no consume la suscripción.

`/actualidad` ya exige fuentes cruzadas, texto propio orientado al impacto y una fuente no periodística o
tres medios. Su tarea recibirá la instrucción explícita de usar El País con estas mismas reglas y un máximo
de dos búsquedas por corrida. CheckLeaked sigue recibiendo únicamente las notas públicas de seguridad por
`GET /api/actualidad?tema=seguridad`.

## Alternativas consideradas

1. **Sólo recursos públicos (RSS, buscador y notas abiertas).** Menos fricción, pero deja afuera el beneficio
   premium que el dueño pidió expresamente.
2. **Premium únicamente para investigación privada.** Es la propuesta anterior; el dueño la amplió para
   permitir republicación transformada con filtro de IA. Sigue siendo el fallback si una nota no supera el filtro.
3. **Premium con síntesis propia publicable (elegida).** Aprovecha la suscripción y usa la tubería editorial ya
   existente sin redistribuir el artículo.
4. **Ingesta automática del texto premium en las apps o una API propia.** Descartada: mayor exposición de
   contenido, almacenamiento innecesario y ningún filtro editorial humano/agente por nota.

## Implementación y verificación

- Nuevo directorio privado `elpais-mcp/`, con README, servidor stdio y pruebas del protocolo, extracción,
  límites y detección de sesión. Sin cambios en el backend público ni en el esquema de Actualidad.
- Documentar la configuración CDP local (`127.0.0.1:19222` en esta PC mediante el túnel existente;
  `127.0.0.1:9222` en la OMEN 15) sin abrir túneles nuevos ni usar otro navegador.
- Pruebas con HTML público y premium representativo, y humo MCP. Después, el dueño inicia sesión una vez en
  el Chrome compartido y se valida una búsqueda y una lectura premium reales.
- Actualizar la tarea `Cambio-LinkedIn-Actualidad` para consultar el MCP y aplicar el filtro. No se publica
  ninguna nota durante la verificación técnica.

## Fuera de alcance

Login automático, almacenamiento de credenciales, comentarios o acciones en El País, descarga masiva del
archivo histórico, republicación literal, imágenes, newsletter premium y modificaciones a la importación de
inmuebles de El País (producto y permiso separados).
