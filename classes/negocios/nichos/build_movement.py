# Arma movimiento.json: por dónde pasa la gente, para saber cuánto ayuda una ubicación a un local de comida.
#
# Uso: python build_movement.py <carpeta con paradas.csv y polos_osm.csv>
#
#   paradas.csv    ascensos por parada en un día hábil de octubre de 2026 (Intendencia de Montevideo, datos abiertos,
#                  «Viajes realizados en los ómnibus del STM», y el geoservicio de paradas). Columnas: lat, lng, habil y
#                  primer_tramo_15_20, los que toman ahí el primer ómnibus de vuelta: gente que estaba en la zona.
#   polos_osm.csv  puntos de OpenStreetMap (ODbL, © colaboradores de OpenStreetMap). Columnas: categoria, lat, lng.
#
# Cada punto va en diezmilésimas de grado (11 m).
import csv
import json
import os
import sys

folder = sys.argv[1]
KINDS = {
    "offices": {"oficina", "oficina_publica", "banco", "hospital", "clinica"},
    "shopping": {"supermercado", "shopping", "mercado_feria", "terminal"},
    "beaches": {"playa"},
}


def rows(name):
    with open(os.path.join(folder, name), encoding="utf8") as file:
        return [row for row in csv.DictReader(file) if row["lat"]]


def flat(value):
    return round(float(value or 0) * 1e4)


places = rows("polos_osm.csv")
stops = [
    number
    for row in rows("paradas.csv")
    for number in (flat(row["lat"]), flat(row["lng"]), round(float(row["habil"] or 0)), round(float(row["primer_tramo_15_20"] or 0)))
]
data = {"stops": stops}
for name, kinds in KINDS.items():
    data[name] = [number for row in places if row["categoria"] in kinds for number in (flat(row["lat"]), flat(row["lng"]))]
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "movimiento.json"), "w", newline="\n") as file:
    file.write(json.dumps(data, separators=(",", ":")) + "\n")
print({name: len(values) for name, values in data.items()}, "ascensos", sum(stops[2::4]))
