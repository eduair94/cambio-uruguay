import logging

import requests

from odoo import api, fields, models

_logger = logging.getLogger(__name__)

API_URL = "https://api.cambio-uruguay.com/"
USER_AGENT = "odoo-cambio-uruguay/1.0 (+https://cambio-uruguay.com/odoo-tipo-de-cambio-uruguay)"
# Casa de cambio o banco (campo "origin" de la API) y lado: "sell" = venta, "buy" = compra.
ORIGIN = "brou"
SIDE = "sell"


class ResCurrency(models.Model):
    _inherit = "res.currency"

    @api.model
    def _cambio_uruguay_update_rates(self):
        response = requests.get(API_URL, headers={"User-Agent": USER_AGENT}, timeout=30)
        response.raise_for_status()
        quotes = {
            row["code"]: row
            for row in response.json()
            if row.get("origin") == ORIGIN and not row.get("type")
        }
        # La fecha de Uruguay, no la del usuario del cron (que suele no tener zona y daría la de UTC:
        # después de las 21:00 la tasa quedaría fechada al día siguiente).
        today = fields.Date.context_today(self.with_context(tz="America/Montevideo"))
        # sudo: cada compañía en pesos recibe su tasa aunque el usuario del cron no tenga acceso a todas.
        rates = self.env["res.currency.rate"].sudo()
        companies = self.env["res.company"].sudo().search([("currency_id.name", "=", "UYU")])
        for currency in self.search([("name", "in", list(quotes))]):
            pesos = quotes[currency.name].get(SIDE)
            if not pesos:
                continue
            for company in companies:
                values = {"rate": 1.0 / pesos}
                existing = rates.search(
                    [
                        ("currency_id", "=", currency.id),
                        ("company_id", "=", company.id),
                        ("name", "=", today),
                    ],
                    limit=1,
                )
                if existing:
                    existing.write(values)
                else:
                    rates.create(
                        dict(values, name=today, currency_id=currency.id, company_id=company.id)
                    )
            _logger.info("Cambio Uruguay: 1 %s = %s UYU (%s, %s)", currency.name, pesos, ORIGIN, SIDE)
