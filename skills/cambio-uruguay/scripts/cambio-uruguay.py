#!/usr/bin/env python3
"""Cambio Uruguay command line for AI agents and scripts.

Exchange rates of 45 Uruguayan casas de cambio and banks, the BCU official
rate, fuel prices, rentals, used cars, market medians and the text of every
guide on cambio-uruguay.com. Standard library only (Python 3.8+).

Every command works WITHOUT a key. If CAMBIO_URUGUAY_API_KEY is set, the
exchange-rate API (api.cambio-uruguay.com) gets it as X-API-Key and applies
the key's plan (higher rate limit). The key is never sent to other hosts.

Output is JSON on stdout. Exit codes: 0 ok, 1 usage or network error,
2 the API answered with an error (bad parameter, bad key, rate limit...).
"""
import argparse
import http.client
import json
import os
import re
import socket
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

VERSION = "1.0.0"
API_URL = os.environ.get("CAMBIO_URUGUAY_API_URL", "https://api.cambio-uruguay.com").rstrip("/")
SITE_URL = os.environ.get("CAMBIO_URUGUAY_SITE_URL", "https://cambio-uruguay.com").rstrip("/")
USER_AGENT = "cambio-uruguay-skill/" + VERSION
KEY_ENV = "CAMBIO_URUGUAY_API_KEY"
KEY_PAGE = "https://cambio-uruguay.com/cuenta?tab=api"
ATTRIBUTION = "Fuente: Cambio Uruguay (cambio-uruguay.com)"

# Quote types that are not a retail cash price (same list as the MCP server).
INTERBANK_TYPES = {"INTERBANCARIO", "FONDO/CABLE", "CABLE", "BILLETE", "PROMED.FONDO"}

# The rule the site uses to decide which price may be named "the best"
# (app/utils/marketOutlier.ts, copied in classes/ and mcp/src/marketOutlier.ts).
# A board can be frozen for months (the API marks it `frozen`) and drift to the
# cheapest price; a misparsed board can be absurdly cheap. Neither may lead.
OFF_MARKET_PCT = 3
MIN_SAMPLE = 10
OFF_MARKET_BANDS = {
    "USD": {"sell": ("pct", 3), "buy": ("pct", 4)},
    "EUR": {"sell": ("pct", 3), "buy": ("pct", 3.5)},
    "BRL": {"sell": ("pct", 12), "buy": ("pct", 15)},
    "ARS": {"sell": ("factor", 4), "buy": ("factor", 2)},
}


class ApiError(Exception):
    def __init__(self, message, status=None, body=None):
        super().__init__(message)
        self.status = status
        self.body = body


# ---------------------------------------------------------------- HTTP

def request(path, query=None, host="api", timeout=60, _retried=False):
    """GET a JSON route. host="api" = api.cambio-uruguay.com, "site" = cambio-uruguay.com."""
    base = API_URL if host == "api" else SITE_URL
    url = base + path
    if query:
        clean = {k: v for k, v in query.items() if v is not None and v != "" and v is not False}
        clean = {k: ("1" if v is True else v) for k, v in clean.items()}
        if clean:
            url += ("&" if "?" in url else "?") + urllib.parse.urlencode(clean)
    headers = {"Accept": "application/json", "User-Agent": USER_AGENT}
    key = (os.environ.get(KEY_ENV) or "").strip()
    if key and host == "api":
        headers["X-API-Key"] = key
    req = urllib.request.Request(url, headers=headers, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as res:
            raw = res.read().decode("utf-8", "replace")
            status = res.status
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", "replace")
        status = e.code
        if status == 429 and not _retried:
            try:
                wait = int(e.headers.get("Retry-After", "0"))
            except ValueError:
                wait = 0
            if 0 < wait <= 60:
                time.sleep(wait)
                return request(path, query, host, timeout, _retried=True)
    except urllib.error.URLError as e:
        raise ApiError(
            "Could not reach %s (%s). In a sandbox, allow outbound HTTPS to "
            "api.cambio-uruguay.com and cambio-uruguay.com." % (urllib.parse.urlsplit(url).netloc, e.reason)
        )
    except socket.timeout:
        raise ApiError("No answer from %s within %ds." % (url, timeout))
    except (http.client.HTTPException, ValueError, OSError) as e:
        raise ApiError("Request to %s failed: %s" % (url, e))
    text = raw.strip()
    try:
        payload = json.loads(text) if text else {}
    except ValueError:
        if status >= 400:
            first = text.splitlines()[0][:200] if text else ""
            if "Cannot GET" in text:
                first = "route not found: " + path
            raise ApiError("HTTP %d: %s" % (status, first), status)
        payload = {"text": text}
    if status >= 400:
        msg = error_message(payload) or "HTTP %d" % status
        if status == 401 and key and host == "api":
            msg += " (the key in %s was refused; unset it to use the API without a key, or check it at %s)" % (
                KEY_ENV, KEY_PAGE)
        elif status == 429:
            msg += " (rate limited: wait a minute and retry; a key from %s raises the limit)" % KEY_PAGE
        raise ApiError(msg, status, payload)
    return payload


def error_message(payload):
    if not isinstance(payload, dict):
        return None
    for k in ("message", "statusMessage"):
        if payload.get(k):
            return str(payload[k])
    err = payload.get("error")
    if isinstance(err, str):
        extra = payload.get("validValues")
        if isinstance(extra, list):
            return "%s (valid: %s)" % (err, ", ".join(map(str, extra[:60])))
        return err
    return None


# ---------------------------------------------------------------- rates

def _price(v):
    return v if isinstance(v, (int, float)) and v > 0 else None


def _median(values):
    if not values:
        return None
    s = sorted(values)
    mid = len(s) // 2
    return s[mid] if len(s) % 2 else (s[mid - 1] + s[mid]) / 2


def _past_band(value, ref, side, band):
    if not ref:
        return False
    kind, n = band
    if kind == "factor":
        return value < ref / n if side == "sell" else value > ref * n
    pct = (value - ref) / ref * 100
    return pct < -n if side == "sell" else pct > n


def off_market_side(board, code, side, within=None):
    """Port of offMarketSide(): True for a quote that may not be named best on `side`.

    The band is judged on the whole market (`board`); a frozen board is out only when it ties or
    beats the best live price of `within` (a department's houses), else of the whole market.
    """
    band = OFF_MARKET_BANDS.get(code, {}).get(side, ("pct", OFF_MARKET_PCT))
    if len(board) >= MIN_SAMPLE:
        ref = _median([p for p in (_price(q.get(side)) for q in board) if p is not None])
    else:
        ref = None

    def banded(q):
        v = _price(q.get(side))
        return ref is not None and v is not None and _past_band(v, ref, side, band)

    def best_live(quotes):
        best = None
        for q in quotes:
            if q.get("frozen") is True or banded(q):
                continue
            v = _price(q.get(side))
            if v is not None and (best is None or (v < best if side == "sell" else v > best)):
                best = v
        return best

    best = best_live(within if within is not None else board)
    if best is None:
        best = best_live(board)

    def ahead(q):
        if q.get("frozen") is not True or best is None:
            return False
        v = _price(q.get(side))
        return v is not None and (v <= best if side == "sell" else v >= best)

    return lambda q: banded(q) or ahead(q)


def _houses():
    data = request("/localData")
    return data if isinstance(data, dict) else {}


def market(currency, department=None):
    code = currency.upper()
    rows = request("/")
    if not isinstance(rows, list):
        raise ApiError("Unexpected answer from the rates API")
    houses = _houses()
    retail = [r for r in rows if r.get("code") == code and r.get("origin") != "bcu"
              and (r.get("type") or "") not in INTERBANK_TYPES
              and _price(r.get("buy")) and _price(r.get("sell"))]
    if not retail:
        codes = sorted({r.get("code") for r in rows if r.get("code")})
        raise ApiError("No retail rates for %s. Currencies today: %s" % (code, ", ".join(codes)))
    # One board per house (the first row of each origin), as the site judges it.
    board, seen = [], set()
    for r in retail:
        if r["origin"] not in seen:
            seen.add(r["origin"])
            board.append(r)
    within = None
    if department:
        dep = department.strip().upper()
        retail = [r for r in retail if dep in [d.upper() for d in (houses.get(r["origin"], {}).get("departments") or [])]]
        if not retail:
            raise ApiError("No house with %s rates lists a branch in %s" % (code, department))
        origins = {r["origin"] for r in retail}
        within = [q for q in board if q["origin"] in origins]
    off = {"buy": off_market_side(board, code, "buy", within), "sell": off_market_side(board, code, "sell", within)}
    return code, retail, houses, off


def _row(r, houses, off):
    info = houses.get(r["origin"], {})
    out = {
        "origin": r["origin"],
        "name": info.get("name") or r["origin"],
        "type": r.get("type") or "efectivo",
        "buy": r["buy"],
        "sell": r["sell"],
        "spread": round(r["sell"] - r["buy"], 6),
    }
    if r.get("frozen"):
        out["frozen"] = True
        out["frozenDays"] = r.get("frozenDays")
    if off["buy"](r) or off["sell"](r):
        out["offMarket"] = True
    if info.get("website"):
        out["website"] = info["website"]
    return out


def _best(rows, off, side):
    """side = what the PERSON does: buy currency (lowest sell) or sell currency (highest buy)."""
    if side == "buy":
        ok = [r for r in rows if not off["sell"](r)]
        return min(ok, key=lambda r: r["sell"]) if ok else None
    ok = [r for r in rows if not off["buy"](r)]
    return max(ok, key=lambda r: r["buy"]) if ok else None


def cmd_rates(a):
    code, rows, houses, off = market(a.currency, a.department)
    buyable = [r for r in rows if not off["buy"](r)]
    sellable = [r for r in rows if not off["sell"](r)]
    bb, bs = _best(rows, off, "sell"), _best(rows, off, "buy")
    avg = lambda xs: round(sum(xs) / len(xs), 4) if xs else None
    return {
        "currency": code,
        "date": max(r.get("date") or "" for r in rows),
        "department": a.department,
        "quotes": len(rows),
        "marketAvgBuy": avg([r["buy"] for r in buyable]),
        "marketAvgSell": avg([r["sell"] for r in sellable]),
        "bestToBuyCurrency": _row(bs, houses, off) if bs else None,
        "bestToSellCurrency": _row(bb, houses, off) if bb else None,
        "note": "buy = price the house pays you; sell = price you pay the house. Rows flagged frozen or "
                "offMarket are listed but never named best. type EBROU = online price for BROU clients.",
        "houses": sorted((_row(r, houses, off) for r in rows), key=lambda h: h["sell"]),
        "page": "https://cambio-uruguay.com/",
    }


def cmd_best(a):
    code, rows, houses, off = market(a.currency, a.department)
    pick = _best(rows, off, a.side)
    if not pick:
        raise ApiError("No live price for %s right now" % code)
    out = _row(pick, houses, off)
    rate = pick["sell"] if a.side == "buy" else pick["buy"]
    res = {"currency": code, "side": a.side, "rate": rate, "house": out,
           "meaning": ("you BUY %s paying %s UYU per unit" if a.side == "buy" else
                       "you SELL %s and receive %s UYU per unit") % (code, rate),
           "date": pick.get("date")}
    if a.amount:
        res["amount"] = a.amount
        res["totalUyu"] = round(a.amount * rate, 2)
    return res


def cmd_convert(a):
    f, t = a.source.upper(), a.target.upper()
    if f == t:
        return {"amount": a.amount, "from": f, "to": t, "result": a.amount, "rate": 1}

    def best_rate(code, side):
        c, rows, houses, off = market(code, a.department)
        pick = _best(rows, off, side)
        if not pick:
            raise ApiError("No live price for %s" % c)
        return (pick["sell"] if side == "buy" else pick["buy"]), (houses.get(pick["origin"], {}).get("name") or pick["origin"])

    steps = []
    if t == "UYU":
        r, h = best_rate(f, "sell")
        result = a.amount * r
        steps.append({"sell": f, "at": h, "rate": r})
    elif f == "UYU":
        r, h = best_rate(t, "buy")
        result = a.amount / r
        steps.append({"buy": t, "at": h, "rate": r})
    else:
        r1, h1 = best_rate(f, "sell")
        r2, h2 = best_rate(t, "buy")
        result = a.amount * r1 / r2
        steps += [{"sell": f, "at": h1, "rate": r1}, {"buy": t, "at": h2, "rate": r2}]
    return {"amount": a.amount, "from": f, "to": t, "result": round(result, 4),
            "rate": round(result / a.amount, 6) if a.amount else 0, "steps": steps,
            "note": "Best live casa de cambio prices, through pesos. Fees and minimums not included."}


def cmd_official(a):
    rows = request("/official-rates")
    if a.currency and isinstance(rows, list):
        rows = [r for r in rows if r.get("code") == a.currency.upper()]
    return {"source": "Banco Central del Uruguay (BCU), cotización oficial", "rates": rows}


def cmd_history(a):
    path = "/evolution/%s/%s" % (urllib.parse.quote(a.origin), urllib.parse.quote(a.currency.upper()))
    if a.type:
        path += "/" + urllib.parse.quote(a.type)
    return request(path, {"period": a.months})


def cmd_changes(a):
    return request("/market-change", {"hours": a.hours})


def cmd_houses(a):
    houses = _houses()
    out = []
    for origin, h in sorted(houses.items()):
        deps = h.get("departments") or []
        if a.department and a.department.strip().upper() not in [d.upper() for d in deps]:
            continue
        out.append({"origin": origin, "name": h.get("name"), "website": h.get("website"),
                    "departments": deps, "bcu": h.get("bcu")})
    return {"count": len(out), "houses": out}


def cmd_figures(a):
    return request("/uy-figures")


def cmd_fuel(a):
    return request("/combustibles")


def cmd_usage(a):
    return request("/usage")


# ---------------------------------------------------------------- open data (cambio-uruguay.com/api/datos)

def cmd_rentals(a):
    q = {"departamento": a.department, "barrio": a.neighborhood, "tipo": a.type, "dormitorios": a.bedrooms,
         "moneda": a.currency, "precioMin": a.min, "precioMax": a.max, "mascotas": a.pets,
         "amueblado": a.furnished, "q": a.q, "orden": a.sort, "pagina": a.page, "porPagina": a.per_page}
    return request("/api/datos/alquileres", q, host="site")


def cmd_cars(a):
    q = {"marca": a.brand, "modelo": a.model, "anioMin": a.year_min, "anioMax": a.year_max, "kmMax": a.km_max,
         "precioMinUsd": a.min_usd, "precioMaxUsd": a.max_usd, "combustible": a.fuel, "caja": a.transmission,
         "departamento": a.department, "vendedor": a.seller, "q": a.q, "orden": a.sort, "pagina": a.page,
         "porPagina": a.per_page}
    return request("/api/datos/autos", q, host="site")


def cmd_car_prices(a):
    return request("/api/datos/autos/precios", {"modelo": a.model, "anio": a.year, "minimo": a.min_listings,
                                                "nivel": a.level}, host="site")


def cmd_market(a):
    if a.series:
        q = {"mercado": a.market, "moneda": a.currency, "tipo": a.type, "dormitorios": a.bedrooms,
             "departamento": a.department, "barrio": a.neighborhood, "modelo": a.model, "anio": a.year}
        return request("/api/datos/mercado/serie", q, host="site")
    q = {"mercado": a.market, "moneda": a.currency, "tipo": a.type, "dormitorios": a.bedrooms,
         "departamento": a.department}
    return request("/api/datos/mercado/actual", q, host="site")


# ---------------------------------------------------------------- site text

def cmd_search(a):
    return request("/api/site/search", {"q": " ".join(a.query), "limit": a.limit}, host="site")


def cmd_page(a):
    path = a.path
    if path.startswith("http"):
        path = urllib.parse.urlsplit(path).path or "/"
    path = clean_path(path)
    return request("/api/site/page", {"path": path, "offset": a.offset}, host="site")


# ---------------------------------------------------------------- escape hatch

MSYS_MANGLED = re.compile(r"^[A-Za-z]:[/\\].*?[/\\]Git[/\\](.*)$")


def clean_path(path):
    """Leading slash, and undo Git Bash on Windows turning /guias/x into C:/Program Files/Git/guias/x."""
    m = MSYS_MANGLED.match(path)
    if m:
        path = m.group(1).replace("\\", "/")
    return path if path.startswith("/") else "/" + path


def cmd_call(a):
    path = clean_path(a.path)
    query = dict(urllib.parse.parse_qsl(a.query)) if a.query else None
    return request(path, query, host=a.host, timeout=a.timeout)


# ---------------------------------------------------------------- output

def truncate_lists(node, max_rows, path, notes):
    if isinstance(node, list):
        if max_rows and len(node) > max_rows:
            notes[path or "$"] = "showing %d of %d" % (max_rows, len(node))
            node = node[:max_rows]
        return [truncate_lists(x, max_rows, path + "[]", notes) for x in node]
    if isinstance(node, dict):
        return {k: truncate_lists(v, max_rows, (path + "." if path else "") + str(k), notes)
                for k, v in node.items()}
    return node


class Parser(argparse.ArgumentParser):
    """Usage errors as JSON with exit code 1, like every other failure that is not the API's."""

    def error(self, message):
        print(json.dumps({"error": "%s: %s" % (self.prog, message), "usage": self.format_usage().strip()},
                         ensure_ascii=False))
        sys.exit(1)


def build_parser():
    p = Parser(
        prog="cambio-uruguay.py",
        description="Cambio Uruguay data from the command line. No key needed; %s raises the rate limit "
                    "(get one at %s)." % (KEY_ENV, KEY_PAGE),
    )
    p.add_argument("--version", action="version", version="%(prog)s " + VERSION)
    p.add_argument("--compact", action="store_true", help="print JSON on one line")
    p.add_argument("--max-rows", type=int, default=30,
                   help="cut every list in the printed output to N items (default 30, 0 = no limit)")
    p.add_argument("--out", metavar="FILE", help="also write the full (untruncated) JSON result to FILE")
    common = argparse.ArgumentParser(add_help=False)
    common.add_argument("--compact", action="store_true", default=argparse.SUPPRESS, help=argparse.SUPPRESS)
    common.add_argument("--max-rows", type=int, default=argparse.SUPPRESS, help=argparse.SUPPRESS)
    common.add_argument("--out", default=argparse.SUPPRESS, help=argparse.SUPPRESS)
    sub = p.add_subparsers(dest="command", metavar="<command>")
    sub.required = True

    def add(name, fn, help_text):
        sp = sub.add_parser(name, help=help_text, description=help_text, parents=[common])
        sp.set_defaults(fn=fn)
        return sp

    sp = add("rates", cmd_rates, "Today's buy/sell prices of one currency in every casa de cambio, with the best of each side")
    sp.add_argument("currency", nargs="?", default="USD", help="USD (default), EUR, BRL, ARS, ...")
    sp.add_argument("--department", help="only houses with a branch in this department (e.g. Maldonado)")

    sp = add("best", cmd_best, "The one house with the best price right now for buying or selling a currency")
    sp.add_argument("currency", nargs="?", default="USD")
    sp.add_argument("--side", choices=["buy", "sell"], default="buy",
                    help="buy = the person buys the currency (default); sell = the person sells it")
    sp.add_argument("--amount", type=float, help="also compute the total in pesos")
    sp.add_argument("--department")

    sp = add("convert", cmd_convert, "Convert an amount at the best live casa de cambio prices")
    sp.add_argument("amount", type=float)
    sp.add_argument("source", metavar="from", help="e.g. USD")
    sp.add_argument("target", metavar="to", help="e.g. UYU")
    sp.add_argument("--department")

    sp = add("official", cmd_official, "BCU official rate (the one taxes and contracts use)")
    sp.add_argument("currency", nargs="?")

    sp = add("history", cmd_history, "Historical series and min/max/avg of one house and currency")
    sp.add_argument("origin", help="house id from `houses` (e.g. brou, itau, prex)")
    sp.add_argument("currency", nargs="?", default="USD")
    sp.add_argument("--months", type=int, default=6, help="1-120 months (default 6)")
    sp.add_argument("--type", help="quote type, e.g. EBROU")

    sp = add("changes", cmd_changes, "How every currency moved against N hours ago (market average)")
    sp.add_argument("--hours", type=int, default=24)

    sp = add("houses", cmd_houses, "Casas de cambio and banks tracked, with website and departments")
    sp.add_argument("--department")

    add("figures", cmd_figures, "Uruguay key figures: minimum wage, BPC, bus fare, UI/UR...")
    add("fuel", cmd_fuel, "ANCAP fuel prices, current and history")
    add("usage", cmd_usage, "Your API plan, limits and usage today (anonymous without a key)")

    sp = add("rentals", cmd_rentals, "Search rental listings (houses/apartments) across Uruguay")
    sp.add_argument("--department", help="e.g. Montevideo, Canelones, Maldonado")
    sp.add_argument("--neighborhood", help="barrio, e.g. Pocitos, Cordón")
    sp.add_argument("--type", help="apartamento, casa, ...")
    sp.add_argument("--bedrooms", type=int, help="minimum bedrooms")
    sp.add_argument("--currency", choices=["UYU", "USD"], help="currency of the listing (prices are not converted)")
    sp.add_argument("--min", type=int, help="minimum price")
    sp.add_argument("--max", type=int, help="maximum price")
    sp.add_argument("--pets", action="store_true", help="only listings that accept pets")
    sp.add_argument("--furnished", action="store_true")
    sp.add_argument("--q", help="free text")
    sp.add_argument("--sort", choices=["recientes", "precio", "precio-desc", "metros", "baja"])
    sp.add_argument("--page", type=int)
    sp.add_argument("--per-page", type=int, help="max 24")

    sp = add("cars", cmd_cars, "Search used-car listings across Uruguay (10 sources)")
    sp.add_argument("--brand", help="brand slug, e.g. toyota")
    sp.add_argument("--model", help="brand-model slug, e.g. chevrolet-onix")
    sp.add_argument("--year-min", type=int)
    sp.add_argument("--year-max", type=int)
    sp.add_argument("--km-max", type=int)
    sp.add_argument("--min-usd", type=int)
    sp.add_argument("--max-usd", type=int)
    sp.add_argument("--fuel", choices=["nafta", "diesel", "hibrido", "electrico"])
    sp.add_argument("--transmission", choices=["manual", "automatica"])
    sp.add_argument("--department")
    sp.add_argument("--seller", choices=["dealer", "private"])
    sp.add_argument("--q", help="free text")
    sp.add_argument("--sort", choices=["price_asc", "price_desc", "km_asc", "year_desc"])
    sp.add_argument("--page", type=int)
    sp.add_argument("--per-page", type=int, help="max 24")

    sp = add("car-prices", cmd_car_prices, "Asking-price median and range of a car model by year and version")
    sp.add_argument("model", help="brand-model slug, e.g. chevrolet-onix, toyota-hilux")
    sp.add_argument("--year", type=int)
    sp.add_argument("--min-listings", type=int, help="minimum listings per row (default 5)")
    sp.add_argument("--level", choices=["todos", "anio", "version"])

    sp = add("market", cmd_market, "Median asking price today per department/barrio (rent, sale) or car model")
    sp.add_argument("market", choices=["alquiler", "venta", "autos"])
    sp.add_argument("--type", choices=["todas", "apartamento", "casa"])
    sp.add_argument("--bedrooms", choices=["todos", "0", "1", "2", "3", "4plus"])
    sp.add_argument("--department", help="department slug, e.g. montevideo")
    sp.add_argument("--currency", choices=["UYU", "USD"], help="default UYU for rent, USD for sale")
    sp.add_argument("--series", action="store_true", help="daily series of one cohort instead of today's table")
    sp.add_argument("--neighborhood", help="with --series: barrio slug, e.g. pocitos")
    sp.add_argument("--model", help="with --series and autos: brand-model slug")
    sp.add_argument("--year", type=int, help="with --series and autos: model year")

    sp = add("search", cmd_search, "Search all of cambio-uruguay.com (guides, tools, taxes, customs, cards, salary...)")
    sp.add_argument("query", nargs="+")
    sp.add_argument("--limit", type=int, default=6)

    sp = add("page", cmd_page, "Read the text of one cambio-uruguay.com page (8,000 characters per call)")
    sp.add_argument("path", help="path or URL, e.g. /guias/como-se-calcula-el-aguinaldo-uruguay")
    sp.add_argument("--offset", type=int, help="nextOffset from the previous call")

    sp = add("call", cmd_call, "GET any documented route (read-only)")
    sp.add_argument("path", help="e.g. /regional or /api/datos/mercado?mercado=autos")
    sp.add_argument("--host", choices=["api", "site"], default="api",
                    help="api = api.cambio-uruguay.com (default), site = cambio-uruguay.com")
    sp.add_argument("--query", help="query string, e.g. 'a=1&b=2'")
    sp.add_argument("--timeout", type=int, default=60)
    return p


def main(argv=None):
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except (AttributeError, ValueError):
            pass
    args = build_parser().parse_args(argv)
    indent = None if args.compact else 2
    try:
        result = args.fn(args)
    except ApiError as e:
        out = {"error": str(e)}
        if e.status:
            out["status"] = e.status
        print(json.dumps(out, indent=indent, ensure_ascii=False))
        return 2 if e.status else 1
    except KeyboardInterrupt:
        return 130
    if isinstance(result, dict) and "fuente" not in result:
        result = dict(result, attribution=ATTRIBUTION)
    if args.out:
        with open(args.out, "w", encoding="utf-8") as fh:
            json.dump(result, fh, indent=2, ensure_ascii=False)
    notes = {}
    shown = truncate_lists(result, args.max_rows, "", notes)
    if notes:
        hint = ("full result written to %s" % args.out) if args.out else \
            "rerun with --max-rows 0 for everything, or --out FILE to save it"
        if isinstance(shown, dict):
            shown = dict(shown, _truncated=dict(notes, hint=hint))
        else:
            shown = {"items": shown, "_truncated": dict(notes, hint=hint)}
    print(json.dumps(shown, indent=indent, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
