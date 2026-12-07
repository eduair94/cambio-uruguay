import logging

import requests

from odoo import api, fields, models

_logger = logging.getLogger(__name__)

API_URL = "https://api.cambio-uruguay.com/"
USER_AGENT = "odoo-cambio-uruguay/1.0 (+https://cambio-uruguay.com/odoo-tipo-de-cambio-uruguay)"
# De dónde sale la cotización (campo "origin" de la API):
#   "bcu"  = la oficial del Banco Central del Uruguay, la de la contabilidad, con el día que
#            publica el BCU (el dólar es el billete);
#   "brou" = la del BROU, o el nombre de cualquier casa de cambio (lista en /parameters/origins).
ORIGIN = "bcu"
# Lado de la cotización de mercado: "sell" = venta, "buy" = compra (el BCU publica un solo valor).
SIDE = "sell"


class ResCurrency(models.Model):
    _inherit = "res.currency"

    @api.model
    def _cambio_uruguay_quotes(self):
        """{código ISO: (pesos por unidad, fecha de la tasa)}."""
        headers = {"User-Agent": USER_AGENT}
        if ORIGIN == "bcu":
            response = requests.get(API_URL + "official-rates", headers=headers, timeout=30)
            response.raise_for_status()
            return {
                row["code"]: (row.get(SIDE) or row.get("sell"), fields.Date.to_date(row["day"]))
                for row in response.json()
                if row.get("primary")
            }
        response = requests.get(API_URL, headers=headers, timeout=30)
        response.raise_for_status()
        # La fecha de Uruguay, no la del usuario del cron (que suele no tener zona y daría la de UTC:
        # después de las 21:00 la tasa quedaría fechada al día siguiente).
        today = fields.Date.context_today(self.with_context(tz="America/Montevideo"))
        return {
            row["code"]: (row.get(SIDE), today)
            for row in response.json()
            if row.get("origin") == ORIGIN and not row.get("type")
        }

    @api.model
    def _cambio_uruguay_update_rates(self):
        quotes = self._cambio_uruguay_quotes()
        # sudo: cada compañía en pesos recibe su tasa aunque el usuario del cron no tenga acceso a todas.
        rates = self.env["res.currency.rate"].sudo()
        companies = self.env["res.company"].sudo().search([("currency_id.name", "=", "UYU")])
        for currency in self.search([("name", "in", list(quotes))]):
            pesos, day = quotes[currency.name]
            if not pesos:
                continue
            for company in companies:
                values = {"rate": 1.0 / pesos}
                existing = rates.search(
                    [
                        ("currency_id", "=", currency.id),
                        ("company_id", "=", company.id),
                        ("name", "=", day),
                    ],
                    limit=1,
                )
                if existing:
                    existing.write(values)
                else:
                    rates.create(
                        dict(values, name=day, currency_id=currency.id, company_id=company.id)
                    )
            _logger.info("Cambio Uruguay: 1 %s = %s UYU (%s, %s, %s)", currency.name, pesos, ORIGIN, SIDE, day)
