"""Rehace censo2023.json: los habitantes del Censo 2023 de cada barrio y localidad, repartidos en celdas de 6 segundos.

Se corre a mano, sin base ni red, cuando el INE publique otro censo:
  python -m pip install --target .geolibs numpy openpyxl tifffile pyshp==2.3.1 pyproj==3.7.2 shapely==2.0.7
  PYTHONPATH=.geolibs python classes/negocios/nichos/build_population.py CARPETA classes/negocios/nichos/censo2023.json

CARPETA tiene, con estos nombres:
  c11.xlsx, c15.xlsx  población por localidad y por barrio (INE, Censo 2023, cuadros 11 y 15):
                      https://www.gub.uy/instituto-nacional-estadistica/politicas-y-gestion/tabulados-hogares-poblacion-censo-2023
  corr/01..19.xlsx    correspondencia de zonas 2011-2023, un archivo por departamento (INE, Cartografía, Censo 2023)
  v/ine_zonas_11.*, v/ine_barrios_mvd_nbi85.*  mapas vectoriales 2011 (INE)
  wp.tif              WorldPop 2025, 100 m, constrained (CC BY 4.0):
                      https://data.worldpop.org/GIS/Population/Global_2015_2030/R2025A/2025/URY/v1/100m/constrained/

El total de cada lugar es el del INE. WorldPop sólo dice cómo se reparte adentro: sus totales por ciudad dan entre 0,9 y
1,1 de los del censo, menos en Rivera (0,57), Chuy (0,53) y Young (1,8).
"""
import collections
import json
import sys
import unicodedata
from pathlib import Path

import numpy as np
import openpyxl
import shapefile
from pyproj import Transformer
from shapely import STRtree, points
from shapely.geometry import shape
from tifffile import TiffFile

SOURCE, OUTPUT = Path(sys.argv[1]), Path(sys.argv[2])
WEST, NORTH, PER_DEGREE = -58.44, -30.08, 600
CAPITAL = "01020"  # Montevideo va por barrio


def rows(name):
    return openpyxl.load_workbook(SOURCE / name, read_only=True, data_only=True).worksheets[0].iter_rows(values_only=True)


def fold(text):
    return "".join(c for c in unicodedata.normalize("NFD", text) if unicodedata.category(c) != "Mn").upper().strip()


def layer(name, fields):
    reader = shapefile.Reader(str(SOURCE / "v" / name), encoding="cp1252")
    return [(shape(item.shape.__geo_interface__), item.record) for item in reader.iterShapeRecords(fields=fields)]


# Cada celda habitada de WorldPop, en el UTM de los mapas del INE.
with TiffFile(SOURCE / "wp.tif") as tif:
    page = tif.pages[0]
    raster = page.asarray()
    scale, tie = page.tags["ModelPixelScaleTag"].value, page.tags["ModelTiepointTag"].value
raster = np.where(np.isfinite(raster) & (raster > 0), raster, 0)
line, sample = np.nonzero(raster)
people = raster[line, sample].astype(float)
lng = tie[3] + (sample + 0.5) * scale[0]
lat = tie[4] - (line + 0.5) * scale[1]
tree = STRtree(points(*Transformer.from_crs(4326, 32721, always_xy=True).transform(lng, lat)))
place = np.full(len(people), "", dtype=object)

# La localidad 2023 de cada zona de 2011; después, en Montevideo, el barrio.
matches = collections.defaultdict(collections.Counter)
for department in range(1, 20):
    for index, row in enumerate(rows(f"corr/{department:02}.xlsx")):
        if index and row[0] and row[3]:
            matches[str(row[0]).zfill(10)][str(row[3]).zfill(5)] += 1
zones = [(geometry, matches.get(str(record["CODCOMP"]).zfill(10))) for geometry, record in layer("ine_zonas_11", ["CODCOMP"])]
zones = [(geometry, found.most_common(1)[0][0]) for geometry, found in zones if found]
barrios = layer("ine_barrios_mvd_nbi85", ["NROBARRIO", "NOMBBARR"])
for shapes in (zones, [(geometry, f"b{int(record['NROBARRIO']):02}") for geometry, record in barrios]):
    area, cell = tree.query(np.array([geometry for geometry, _ in shapes], dtype=object), predicate="contains")
    place[cell] = np.array([code for _, code in shapes], dtype=object)[area]

units = {str(row[0]): (row[2], row[1], row[3]) for row in rows("c11.xlsx") if row[0] and str(row[0]).isdigit() and row[0] != CAPITAL}
barrio_codes = {fold(record["NOMBBARR"]): int(record["NROBARRIO"]) for _, record in barrios}
for row in rows("c15.xlsx"):
    if row[0] and isinstance(row[1], (int, float)) and fold(row[0]) in barrio_codes:
        units[f"b{barrio_codes[fold(row[0])]:02}"] = (row[0], "MONTEVIDEO", row[1])
assert sum(code[0] == "b" for code in units) == 62, "falta el nombre de algún barrio"

totals = collections.defaultdict(float)
grid = collections.defaultdict(float)
for code, x, y, value in zip(place, np.floor((lng - WEST) * PER_DEGREE), np.floor((NORTH - lat) * PER_DEGREE), people):
    if code in units:
        totals[code] += value
        grid[(code, int(y), int(x))] += value

cells = collections.defaultdict(list)
for (code, y, x), value in grid.items():
    share = value * units[code][2] / totals[code]
    if share >= 1.5:
        cells[code].append((y, x, round(share)))

out = []
for code in sorted(cells):
    flat, before = [], (0, 0)
    for y, x, value in sorted(cells[code]):
        flat += [y - before[0], x - before[1], value]
        before = (y, x)
    name, department, population = units[code]
    out.append({"code": code, "name": name, "department": department, "population": population, "cells": ",".join(map(str, flat))})
OUTPUT.write_text(json.dumps({"origin": [WEST, NORTH], "perDegree": PER_DEGREE, "units": out}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
print(len(out), "lugares,", sum(map(len, cells.values())), "celdas")
