# Directorio de negocios de Uruguay (`/negocios-uruguay`) y precios del dentista

Pedido del dueño (27/12/2026): directorios de negocios sacados de Google Maps (dentistas, ferreterías…), al día
solos, con vista de mapa y ubicación propia como el de viviendas; en odontología, relevar precios; y usar el
Claude del plan (`claude-api.checkleaked.com`) para el análisis.

## Qué contesta

1. «¿Qué dentista / ferretería / farmacia tengo cerca, y qué dice de sí mismo?» → directorio por rubro, con mapa.
2. «¿Cuánto sale ir al dentista y este presupuesto es caro?» → `/precios-dentista-uruguay`.

## Lo medido (27/12/2026)

- Google Places Nearby pagina bien por el proxy propio. Barrido adaptativo: **314 pedidos → ~860 consultorios**
  y **356 → ~978 ferreterías**, 46 s cada uno. 5.000 pedidos por mes son gratis para toda la clave.
- De 260 dentistas, 96 tienen web, 60 un sitio propio y 221 horario. De 58 sitios propios legibles, 11 (19 %)
  publican al menos un precio de tratamiento y sólo 4 varios. **Una tabla de precios por clínica no alcanza**:
  hace falta una referencia oficial y lo que cuente la gente.
- Demanda (Google Ads, UY, promedio mensual): farmacia 101.000, ferretería 93.000, veterinaria 35.500, gomería
  33.900 (2.900 «24 horas»), dentista 18.300, cerrajería 20.000, óptica 11.200, gimnasio 70.300. «Cuánto sale una
  consulta con el dentista» casi no se busca; se busca el tratamiento (brackets 3.600, carillas 1.300,
  blanqueamiento 1.300, conducto 1.000, implantes 720).

## Enfoques

| | A. Un directorio genérico por rubro (elegido) | B. Un directorio a medida por negocio | C. Capa abierta (Overture) en vez de Google |
|---|---|---|---|
| Sumar un rubro | una entrada en `rubros.ts` | feature entera | igual que A |
| Datos | Google: calificación, estado, dirección | igual | sin calificación ni horario, cerrados sin marcar |
| Costo | ~330 pedidos por rubro por mes | igual | cero, pero 71.000 filas por depurar |

A, porque el valor que cambia entre rubros (precios, servicios) cabe en datos del rubro. C queda como fuente
posible de sitios web si el tope de Google molesta.

Para los precios: (1) sólo lo que publican las clínicas → 6 % de cobertura; (2) rangos de un comparador ajeno →
sin método; (3) **referencia oficial + lo publicado por clínicas con nombre + lo que cuenta la gente, cada capa con
su rótulo** (elegido).

## Directorio

- Rubros v1: dentistas, ferreterías, farmacias, veterinarias, gomerías, cerrajerías, ópticas, gimnasios.
- URLs: `/negocios-uruguay` (hub, todos los idiomas), `/negocios-uruguay/<rubro>`, `/<rubro>/<zona>`,
  `/<rubro>/local/<slug>`. Rubro, zona y ficha sólo en español.
- Zona: departamento, ciudad o barrio de una lista cerrada con demanda; con menos de 4 negocios, `noindex`.
- Ficha indexable sólo si tiene algo que Google Maps no da junto: servicios o precios leídos de su sitio.
- Filtros: departamento, lugar (ciudad/barrio), servicios del rubro, «abre 24 horas / sábados / domingos», con
  sitio web, con precios publicados, calificación mínima; orden por calificación con peso por cantidad de
  opiniones, cercanía y nombre. Mapa y lista comparten filtros. Ubicación: la del teléfono o una dirección
  escrita; no viaja al servidor.
- Teléfono, horario completo, opiniones y fotos: en vivo al tocar, nunca guardados.
- «No lo dice» no es «no lo hace»: un filtro de servicio cuenta sólo lo escrito, y la página lo aclara.

### Mantenerlo al día

`currency-negocios`, diario. Cada rubro se barre cuando su último barrido tiene 26 días o más (uno por corrida; el primer llenado se reparte a 650 consultas por día); un
negocio que falta en un barrido **completo** se pregunta por su id antes de sacarlo, y ninguno se publica con más de
45 días sin verse. Cerrado definitivamente: afuera; cerrado por ahora: se dice. Un barrido flaco (< 60 % del
anterior) no pisa nada y sale con 1. Topes por mes calendario en la base, reservados antes de pedir: 4.000 Nearby y
3.000 Details. Cada respuesta paga se guarda antes de usarla; una corrida cortada sigue donde quedó.

### Claude

Por el gateway del plan, modelo haiku, un pedido por vez. Lee el texto del sitio PROPIO de cada negocio
(robots.txt respetado, UA identificada, hasta 8 páginas) sólo si cambió su huella, y devuelve servicios (lista
cerrada del rubro) y precios. **El código acepta cada dato sólo si su cita está textual en la página, nombra el
servicio y trae ese monto y esa moneda**; promociones, cuotas y planes se rotulan. Sin respuesta, el negocio queda
pendiente y el directorio sale igual. Tope: 150 lecturas por corrida y 300 por día.

## Precios del dentista

Página de contenido en todos los idiomas, con:

1. **Tabla por tratamiento**: arancel de referencia de la AOU (agosto 2026), Facultad de Odontología (2026), y lo que
   publican clínicas con nombre y dirección (rango y cantidad, con enlace). Nunca se promedian entre sí.
2. **«¿Es caro mi presupuesto?»**: se elige tratamiento y monto, y el navegador compara con la tabla. Sin IA y sin
   enviar nada.
3. **«Contá cuánto pagaste»**: tratamiento, monto, departamento, tipo de lugar y mes. Anónimo, con prueba de trabajo.
   Se publica la mediana y el rango con 5 o más reportes de personas distintas, nunca por clínica.
4. **Consulta en tu mutualista**: tope del MSP por prestador (planilla de julio 2026).

Quedan afuera: comparadores sin método, dos sitios sin dirección ni nombre, precios de 2017–2024 y comentarios de foros.

## Riesgo conocido

Las condiciones de Google Maps Platform permiten guardar el `place_id` sin límite y las coordenadas 30 días; el resto
no debería archivarse. El sitio ya guarda nombre, dirección y calificación con fecha y vencimiento en residenciales,
armadores y desarmaderos: se sigue ese criterio, con «Google Maps» como fuente visible y nada con más de 45 días.

## Fuera de esta versión

Registro de habilitación del MSP (ópticas, farmacias) y del MGAP, farmacias de turno (no hay fuente oficial), foto del
presupuesto leída por IA, ranking de más vistos, reclamo de ficha por el dueño del negocio.
