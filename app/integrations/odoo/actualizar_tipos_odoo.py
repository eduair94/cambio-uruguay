"""Actualiza los tipos de cambio de Odoo con cambio-uruguay.com, desde afuera de Odoo.

Sirve para Odoo Online, donde no se pueden instalar módulos propios. Correlo una vez por día
(cron, Programador de tareas de Windows o GitHub Actions). Sólo usa la biblioteca estándar.
Escribe la tasa en cada compañía en pesos uruguayos a la que tenga acceso el usuario, y no
toca las compañías en otra moneda ni las tasas sin compañía.
"""
import json
import os
import urllib.request
import xmlrpc.client
from datetime import datetime, timedelta, timezone

ODOO_URL = os.environ.get("ODOO_URL", "https://tuempresa.odoo.com")
DB = os.environ.get("ODOO_DB", "tuempresa")
USER = os.environ.get("ODOO_USER", "admin@tuempresa.com")
API_KEY = os.environ["ODOO_API_KEY"]  # Preferencias > Seguridad de la cuenta > Nueva clave de API
ORIGIN = os.environ.get("ORIGIN", "brou")  # casa de cambio o banco ("origin" de la API)
SIDE = os.environ.get("SIDE", "sell")  # "sell" = venta, "buy" = compra

request = urllib.request.Request(
    "https://api.cambio-uruguay.com/",
    headers={"User-Agent": "odoo-cambio-uruguay/1.0 (+https://cambio-uruguay.com/odoo-tipo-de-cambio-uruguay)"},
)
with urllib.request.urlopen(request, timeout=30) as response:
    rows = json.load(response)
quotes = {r["code"]: r for r in rows if r.get("origin") == ORIGIN and not r.get("type")}

uid = xmlrpc.client.ServerProxy(f"{ODOO_URL}/xmlrpc/2/common").authenticate(DB, USER, API_KEY, {})
odoo = xmlrpc.client.ServerProxy(f"{ODOO_URL}/xmlrpc/2/object")


def call(model, method, *args, **kwargs):
    return odoo.execute_kw(DB, uid, API_KEY, model, method, list(args), kwargs)


# Uruguay está en UTC-3 todo el año: la fecha de hoy allá, aunque el script corra en un servidor en UTC.
today = datetime.now(timezone(timedelta(hours=-3))).date().isoformat()
allowed = call("res.users", "read", [uid], fields=["company_ids"])[0]["company_ids"]
companies = call(
    "res.company",
    "search_read",
    [["id", "in", allowed], ["currency_id.name", "=", "UYU"]],
    fields=["name"],
    context={"allowed_company_ids": allowed},
)
if not companies:
    raise SystemExit("Ninguna compañía en pesos uruguayos (UYU): no hay nada que actualizar.")

currencies = call("res.currency", "search_read", [["name", "in", list(quotes)]], fields=["name"])
for company in companies:
    context = {"allowed_company_ids": [company["id"]]}
    for currency in currencies:
        pesos = quotes[currency["name"]].get(SIDE)
        if not pesos:
            continue
        values = {"rate": 1.0 / pesos}
        found = call(
            "res.currency.rate",
            "search",
            [
                ["currency_id", "=", currency["id"]],
                ["company_id", "=", company["id"]],
                ["name", "=", today],
            ],
            context=context,
        )
        if found:
            call("res.currency.rate", "write", found, values, context=context)
        else:
            call(
                "res.currency.rate",
                "create",
                dict(values, currency_id=currency["id"], company_id=company["id"], name=today),
                context=context,
            )
        print(f"{company['name']}: 1 {currency['name']} = {pesos} UYU ({ORIGIN}, {SIDE})")
