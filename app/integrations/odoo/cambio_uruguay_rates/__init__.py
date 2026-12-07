from . import models


def post_init_hook(env, registry=None):
    # Odoo 16 pasa (cr, registry); 17 en adelante pasa env.
    if not hasattr(env, "ref"):
        from odoo import SUPERUSER_ID, api

        env = api.Environment(env, SUPERUSER_ID, {})
    cron = env.ref("cambio_uruguay_rates.ir_cron_cambio_uruguay_rates", raise_if_not_found=False)
    # Hasta Odoo 17 un cron nuevo corre una sola vez (numbercall = 1); desde la 18 el campo no existe.
    if cron and "numbercall" in cron._fields:
        cron.numbercall = -1
