# Autos usados: página por marca, fotos y modelo por año (2026-12-26)

Pedido del dueño: «Mostrar imágenes de los modelos, que sea más visual, intuitiva y fácil de navegar.
Crear una página hub específica que muestre los modelos de cada marca y una página por modelo que muestre
los modelos por año y ofertas (disponibilidad). Hacer súper SEO friendly.» Sigue a
`2026-12-26-autos-pagina-por-modelo-design.md`, que ese mismo día había dejado afuera las páginas por marca.

## Demanda medida (DataForSEO, Uruguay, 26/12/2026)

- Marca: «byd usados» 110, «byd usados uruguay» 90, «chevrolet usados» 90, «toyota usados uruguay» 70,
  «suzuki modelos» 210, «volkswagen modelos» 170.
- Modelo y año: «suzuki swift 2015» 110, «toyota hilux 2015» 110, «renault kwid 2018» 70.

## Caminos

1. **Marca, modelo y año como tres niveles de páginas indexadas.** Unas 2.000 páginas por año, casi todas
   con menos de cinco avisos: contenido flaco. Descartado.
2. **Marca y modelo como páginas; el año es una tarjeta dentro del modelo** (elegido). Cada tarjeta dice
   «Swift 2015», cuántos hay y desde cuánto, y abre el directorio ya filtrado.
3. **Sólo filtros en la portada, sin página de marca.** No contesta «chevrolet usados» con una dirección
   propia. Descartado.

## Estructura

```
/autos-usados-uruguay/precios            portada: buscador, marcas, los modelos con foto por marca
/autos-usados-uruguay/marcas/<marca>     todos los modelos de la marca, con foto, y avisos
/autos-usados-uruguay/precios/<modelo>   el modelo: por año, avisos, versiones
```

`/marcas/` va aparte de `/precios/` para no chocar con `[slug]` y para medirse sola en el libro de cambios.
La portada de marcas es la de modelos: `/autos-usados-uruguay/marcas` redirige ahí.

## Decisiones

- **La foto es la de un aviso de hoy**, no de catálogo ni de Wikipedia (330 px, otra generación, licencia).
  La elige el job: Mercado Libre, cinco fotos o más, sin marcas ni riesgo declarado, primero automotoras,
  el aviso más viejo (así no cambia cada hora). Mirado sobre 24 modelos: 23 de 24 mostraban el auto entero.
  Nunca Facebook: esas direcciones vencen a los cuatro días.
- La foto del modelo sale de su año con más avisos.
- Una marca se indexa con dos modelos o más y 20 avisos o más; con uno solo repetiría la página del modelo.
- Logos de Simple Icons (CC0) en un solo SVG; la marca que no está lleva el ícono de auto.
- Los modelos con menos de cinco avisos no tienen página: la de su marca los nombra y abre el directorio.
