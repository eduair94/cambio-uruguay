# Datos del aviso: financiación y otros, leídos del texto

Pedido del dueño (1/1/2027): mostrar la financiación, la primera entrega y los demás datos útiles que el vendedor
escribe en la publicación, y dejar filtrar por ellos en autos, viviendas y los demás directorios.

## Qué se midió

Textos publicados el 1/1/2027. Autos: 15.442 textos; el 47 % habla de financiación, el 49 % de permuta, el 23 % de
único dueño. Motos: 608; 30 %, 38 % y 12 %. Viviendas en venta: 21.565; 10 % de financiación y 8 % de apto banco.
Alquileres: muestra de 5.398; 5 % dice el plazo del contrato y 2 % el depósito. Terrenos: 11.156; 9 %.

## Decisión

- Un lector puro, `classes/advertfacts/`, con reglas y sin IA. Corre en los jobs que arman las filas públicas.
- Cada fila lleva `advert` (`facts` ya era de los terrenos): `says` (una lista cerrada de cosas dichas) y `financing` (las cifras). Un solo contrato para
  todos los directorios, con su espejo en `app/utils/advertFactsPublic.ts`. En alquileres el dato es de cada aviso.
- Precisión antes que cobertura. El silencio nunca es un «no». Una negación se guarda como negación.
- Una entrega calculada (50 % de un precio) se muestra con «≈». Una cifra que no cierra con el precio no se publica.
- Un parámetro de búsqueda para todos: `dice=financia_casa,clearing`. Se exigen todos los elegidos, porque son
  requisitos. Aparte, `entregaMax` en dólares. Terrenos ya tenía «Que tenga» y suma ahí los suyos.
- Cómo se usa y cómo se agrega un dicho: `docs/app/DATOS_DEL_AVISO.md`.

## Otras formas que se descartaron

- **Leer cada texto con IA**: cuesta plata por aviso y cada corrida, y no se puede comprobar contra el texto sin las
  mismas reglas.
- **Un campo por dato y por directorio**: obliga a repetir filtro, faceta, chip, etiqueta y MCP por cada dato.

## Qué queda afuera

Las tasas de interés: casi ningún aviso las dice y la cuenta del crédito vive en `/prestamos-uruguay`. Los requisitos de
ingresos. Los datos de contacto. Computadoras, celulares y artículos para la casa: sus fichas ya leen del texto lo que se
busca ahí.
