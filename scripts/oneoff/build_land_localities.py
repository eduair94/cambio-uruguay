"""Datos oficiales por localidad para los terrenos en venta -> classes/terrenos/localities.json

    python scripts/oneoff/build_land_localities.py <carpeta de trabajo>

Tres fuentes públicas, todas agregadas (ningún padrón ni titular sale de acá):
  * Censos 2011 y 2023 del INE, viviendas por segmento: capas 13 y 14 de INDICADORES_CENSO (MVOT).
  * Histórico de localidades del INE (qué localidad de 2011 es cuál de 2023): `codloc.xlsx`, de la
    página de cartografía del INE. Se baja a mano a la carpeta de trabajo.
  * Padrones de la Dirección Nacional de Catastro (Licencia de Datos Abiertos de Uruguay): el zip del mes de
    https://catalogodatos.gub.uy/dataset/direccion-nacional-de-catastro-padrones-urbanos-y-rurales,
    guardado como `catastro.zip` en la carpeta de trabajo.

El crecimiento de viviendas se publica sólo cuando compara lo mismo: se suman todas las localidades
de 2011 que hoy forman una de 2023, y se descarta la que nació de zona rural o cambió mucho de superficie.
"""
import collections, csv, io, json, statistics, sys, time, unicodedata, urllib.parse, urllib.request, zipfile
from pathlib import Path

import openpyxl

WORK = Path(sys.argv[1])
OUT = Path(__file__).resolve().parents[2] / "classes" / "terrenos" / "localities.json"
CENSUS = "https://sit.mvot.gub.uy/arcgis/rest/services/07_EXTERNO/INDICADORES_CENSO/MapServer/"
# Superficie del perímetro de 2023 sobre el de 2011: fuera de esto el perímetro es otro y la cuenta no compara.
AREA_RATIO = (0.75, 1.5)
MIN_DWELLINGS = 150
MIN_PARCELS = 80


def flat(text):
    plain = unicodedata.normalize("NFD", str(text or "")).encode("ascii", "ignore").decode().lower()
    return " ".join("".join(c if c.isalnum() else " " for c in plain).split())


def grouped(layer, group, sums):
    stats = [{"statisticType": "sum", "onStatisticField": field, "outStatisticFieldName": "s_" + field} for field in sums]
    query = urllib.parse.urlencode({
        "where": "1=1", "groupByFieldsForStatistics": ",".join(group), "outStatistics": json.dumps(stats), "f": "json",
    })
    request = urllib.request.Request(f"{CENSUS}{layer}/query?{query}", headers={"User-Agent": "CambioUruguayBot/1.0"})
    data = json.load(urllib.request.urlopen(request, timeout=90))
    return [feature["attributes"] for feature in data["features"]]


def census():
    sheet = openpyxl.load_workbook(WORK / "codloc.xlsx", read_only=True, data_only=True).worksheets[0]
    parts, homes, name_2023 = collections.defaultdict(set), collections.defaultdict(set), {}
    for row in list(sheet.iter_rows(values_only=True))[1:]:
        now, before = row[1], row[4]
        if not now:
            continue
        name_2023[now] = row[3]
        parts[now].add(before)
        homes[before].add(now)
    past = {f"{int(r['DEPTO']):02d}{int(r['LOCALIDAD']):03d}": r for r in grouped(14, ["DEPTO", "LOCALIDAD"], ["V_TOT", "AREA_HA"])}
    present = {(r["DEPTO"], flat(r["NOMLOC"])): r for r in grouped(13, ["DEPTO", "NOMLOC"], ["VIV_TOT_23", "AREA_HA"])}
    out = {}
    for code, name in name_2023.items():
        row = present.get((code[:2], flat(name)))
        before = parts[code]
        if not row or not before or None in before or any(str(part).endswith("900") for part in before):
            continue
        if any(len(homes[part]) != 1 for part in before) or any(part not in past for part in before):
            continue
        then = sum(past[part]["s_V_TOT"] or 0 for part in before)
        area = sum(past[part]["s_AREA_HA"] or 0 for part in before)
        now = row["s_VIV_TOT_23"] or 0
        if then < MIN_DWELLINGS or not area or not AREA_RATIO[0] <= row["s_AREA_HA"] / area <= AREA_RATIO[1]:
            continue
        name = CENSUS_NAMES.get((code[:2], flat(name)), name)
        out[(code[:2], flat(name))] = {"name": name, "dwellings2011": int(then), "dwellings2023": int(now)}
    return out


# Catastro nombra los departamentos con una letra.
LETTERS = {
    "A": "Canelones", "B": "Maldonado", "C": "Rocha", "D": "Treinta y Tres", "E": "Cerro Largo", "F": "Rivera",
    "G": "Artigas", "H": "Salto", "I": "Paysandú", "J": "Río Negro", "K": "Soriano", "L": "Colonia", "M": "San José",
    "N": "Flores", "O": "Florida", "P": "Lavalleja", "Q": "Durazno", "R": "Tacuarembó", "V": "Montevideo",
}
CODES = {
    "Montevideo": "01", "Artigas": "02", "Canelones": "03", "Cerro Largo": "04", "Colonia": "05", "Durazno": "06",
    "Flores": "07", "Florida": "08", "Lavalleja": "09", "Maldonado": "10", "Paysandú": "11", "Río Negro": "12",
    "Rivera": "13", "Rocha": "14", "Salto": "15", "San José": "16", "Soriano": "17", "Tacuarembó": "18", "Treinta y Tres": "19",
}

# El mismo lugar con el nombre abreviado de Catastro y el del censo. Revisados uno por uno.
SAME_PLACE = {
    ("03", "c de la costa"): "Ciudad de la Costa", ("03", "bal argentino"): "Balneario Argentino", ("03", "b horizonte"): "Bello Horizonte",
    ("03", "guazuvira"): "Guazú - Virá", ("03", "fortin s rosa"): "Fortín de Santa Rosa", ("03", "pque del plata"): "Parque del Plata",
    ("03", "sta lucia este"): "Santa Lucía del Este", ("03", "est atlantida"): "Estación Atlántida", ("03", "colonia nicoli"): "Colonia Nicolich",
    ("03", "aguas corrient"): "Aguas Corrientes", ("03", "est floresta"): "Estación La Floresta", ("03", "totoral sauce"): "Totoral del Sauce",
    ("03", "joanico"): "Juanicó", ("03", "cerrillos"): "Los Cerrillos", ("03", "soca"): "Dr. Francisco Soca",
    ("05", "colonia"): "Colonia del Sacramento", ("05", "nva palmira"): "Nueva Palmira", ("05", "n helvecia"): "Nueva Helvecia",
    ("05", "f sanchez"): "Florencio Sánchez", ("05", "valdense"): "Colonia Valdense", ("05", "o de lavalle"): "Ombúes de Lavalle",
    ("05", "britopolis"): "Playa Britópolis", ("05", "fomento"): "Playa Fomento", ("05", "parant"): "Playa Parant",
    ("05", "blancarena"): "Blanca Arena",
    ("10", "buenos aires"): "Balneario Buenos Aires", ("10", "sce portezuelo"): "Sauce de Portezuelo", ("10", "baln solis"): "Balneario Solís",
    ("10", "faro j ignacio"): "José Ignacio", ("10", "grio aznarez"): "Gregorio Aznárez", ("10", "est las flores"): "Estación Las Flores",
    ("14", "p del diablo"): "Punta del Diablo", ("14", "valizas"): "Barra de Valizas",
}
CENSUS_NAMES = {("03", "argentino"): "Balneario Argentino"}


def cadastre():
    archive = zipfile.ZipFile(WORK / "catastro.zip")
    files = {info.filename.split("/")[-1]: info for info in archive.infolist()}
    rows = lambda name: csv.reader(io.TextIOWrapper(archive.open(files[name]), "latin1"))
    names = {(row[0], row[1]): row[2] for row in rows("Localidades.csv")}
    lots = collections.defaultdict(lambda: {"n": 0, "empty": []})
    for row in rows("Padrones Urbanos.csv"):
        # Régimen común: la propiedad horizontal repite un mismo terreno por cada unidad.
        if row[0] != "CO":
            continue
        entry = lots[(row[1], row[2])]
        entry["n"] += 1
        if int(row[8] or 0) == 0:
            entry["empty"].append(int(row[7] or 0))
    built = collections.defaultdict(lambda: [0, 0])
    for row in rows("Líneas de Construccion.csv"):
        try:
            use, metres, year = int(row[8]), int(row[14]), int(row[15])
        except ValueError:
            continue
        if use != 1:  # vivienda
            continue
        total = built[(row[1], row[2])]
        total[0] += metres
        if 2015 <= year <= time.gmtime().tm_year:
            total[1] += metres
    out = {}
    for key, entry in lots.items():
        if entry["n"] < MIN_PARCELS or key not in names or key[0] not in LETTERS:
            continue
        sizes = [size for size in entry["empty"] if size > 0]
        total, recent = built[key]
        code = CODES[LETTERS[key[0]]]
        name = SAME_PLACE.get((code, flat(names[key])), names[key].title())
        out[(code, flat(name))] = {
            "name": name, "parcels": entry["n"], "emptyPct": round(100 * len(entry["empty"]) / entry["n"]),
            "emptyMedianM2": round(statistics.median(sizes)) if len(sizes) >= 20 else None,
            "builtSince2015Pct": round(100 * recent / total) if total >= 5000 else None,
        }
    return out


if __name__ == "__main__":
    people, land = census(), cadastre()
    by_code = {code: name for name, code in CODES.items()}
    rows = []
    for key in sorted(set(people) | set(land)):
        code, _ = key
        a, b = people.get(key, {}), land.get(key, {})
        rows.append({
            "department": by_code[code], "name": a.get("name") or b.get("name"),
            "dwellings2011": a.get("dwellings2011"), "dwellings2023": a.get("dwellings2023"),
            "parcels": b.get("parcels"), "emptyPct": b.get("emptyPct"), "emptyMedianM2": b.get("emptyMedianM2"),
            "builtSince2015Pct": b.get("builtSince2015Pct"),
        })
    edition = sys.argv[2] if len(sys.argv) > 2 else time.strftime("%Y-%m")
    lines = ",\n".join(json.dumps(row, ensure_ascii=False) for row in rows)
    OUT.write_text(f'{{\n"cadastreEdition": "{edition}",\n"rows": [\n{lines}\n]\n}}\n', encoding="utf-8")
    print(len(rows), "localidades;", len(people), "con censo;", len(land), "con catastro")
