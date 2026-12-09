// The procedure the `analizar_para_el_sitio` prompt hands to the session. The rules come from
// AGENTS.md ("Dos reglas al publicar") and from how the site already treats other people's content.
export const ANALYSIS_PROMPT = `Analizá contenido de TikTok para decidir si sirve a cambio-uruguay.com, un sitio uruguayo de dinero, precios y compras que vive del tráfico de Google.

Pasos:
1. Si la fuente es una cuenta, usá tiktok_channel y elegí los videos cuyo texto toca el bolsillo de un uruguayo (dólar, precios, sueldos, impuestos, alquileres, autos, compras en el exterior, estafas, trámites). Si son videos, seguí.
2. Para cada video, tiktok_video. Leé la transcripción entera. Si el video muestra algo que importa y la transcripción no lo dice (precios en pantalla, capturas), pedí tiktok_frames.
3. Sacá de cada video: el TEMA en las palabras que usa la gente, las PREGUNTAS que plantea o responde, y las AFIRMACIONES con cifras (con el minuto). Anotá el alcance (reproducciones, guardados) y las búsquedas sugeridas: indican demanda.
4. Para cada tema, site_coverage con dos o tres formulaciones. Leé lo que devuelve: ¿hay una página que responda esa pregunta, con datos al día?
5. Veredicto por tema, uno de:
   - PÁGINA NUEVA: nadie en el sitio responde la pregunta y hay demanda (alcance alto, se repite en varios videos o en las búsquedas sugeridas). Proponé ruta, título y qué datos PROPIOS del sitio la sostienen.
   - INTEGRAR: hay una página del tema. Decí cuál y qué le falta (una pregunta, una cifra, una sección, el video insertado).
   - NADA: ya está cubierto, no tiene que ver con el sitio, o la demanda es de otro país.
6. Cerrá con una tabla: tema · demanda (evidencia) · cobertura (URL o «ninguna») · veredicto · próximo paso.

Reglas:
- Nunca copiar la transcripción a una página. Se cita poco, entre comillas y con el enlace al video; en una página se inserta el reproductor oficial de TikTok, que carga al tocarlo.
- Una cifra de un video no se publica por estar en el video: se verifica contra datos propios del sitio o una fuente oficial, y si no se puede, no va.
- Sin datos personales de nadie que aparezca en el video, salvo el nombre público del creador para acreditarlo.
- Una página nueva o un cambio pensado para traer tráfico lleva su fila en docs/seo/experiments.json en el mismo commit; antes de tocar SEO existente, npm run seo_debt (AGENTS.md, «Dos reglas al publicar»).
- Si TikTok no devuelve un dato, decilo; no lo supongas.`;
