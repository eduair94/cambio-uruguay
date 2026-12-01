# Recetas

## 1. "Me voy de viaje, ¿dónde compro 1.500 dólares?"

1. `best USD --side buy --amount 1500` → casa, precio y total en pesos.
2. Si la persona dijo dónde vive: `best USD --side buy --amount 1500 --department Canelones`.
3. `rates USD --max-rows 5` para dar dos alternativas y el promedio del mercado.
4. Respuesta: "Hoy lo más barato es <casa> a $ X (total $ Y). Le siguen <casa 2> y <casa 3>. El promedio
   está en $ Z." Si la casa es `EBROU`, aclarar que es online para clientes del BROU.

## 2. "¿Cuántos reales me dan por 800 dólares para ir a Brasil?"

1. `convert 800 USD BRL` → resultado y las dos casas (vender dólares, comprar reales).
2. Para comparar con cambiar en Brasil: `call /regional/compare --query "currency=BRL&amount=800"`.
3. Respuesta con las dos opciones y la advertencia: precio de mostrador, sin comisiones.

## 3. "¿Me conviene este alquiler de $ 32.000 en Cordón, 2 dormitorios?"

1. `market alquiler --type apartamento --bedrooms 2 --department montevideo` → buscar la fila de Cordón
   (mediana, p25, p75, avisos).
2. Si la persona quiere ver otros: `rentals --department Montevideo --neighborhood Cordón --bedrooms 2 --max 32000 --per-page 5`.
3. Respuesta: dónde cae el precio contra p25–mediana–p75, cuántos avisos sostienen la cifra, 3 avisos
   con su `url`, y que son precios pedidos.

## 4. "¿Cuánto tendría que pagar por un Gol 2015?"

1. `car-prices volkswagen-gol --year 2015` → mediana y rango por año y por versión.
2. `cars --model volkswagen-gol --year-min 2015 --year-max 2015 --sort price_asc --per-page 5` para avisos.
3. Respuesta: rango típico, que depende de versión y km, y los avisos con su enlace. Si el slug no
   existe, probar `cars --q "gol"` y leer `modeloSlug` de un aviso.

## 5. Preguntas generales ("¿cuánto puedo traer por courier sin pagar?")

1. `search courier franquicia` → mirar `pages` (a qué página ir) y `content` (pasajes).
2. `page <path>` de la mejor página para leer el texto entero si el pasaje no alcanza.
3. Respuesta con la cifra, la fecha de `crawledAt` y la URL. Si el sitio no lo cubre, decirlo.
