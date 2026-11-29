---
version: 1
slug: "onviene-pasar-dolares-a-pesos-uruguay-vue-d708c439"
primary_target: "app/pages/conviene-pasar-dolares-a-pesos-uruguay.vue"
related_targets: ["app/utils/usdCarry.ts"]
---

# Surface: /conviene-pasar-dolares-a-pesos-uruguay

Mode: Operate (calculator). Audience: someone in Uruguay holding dollars who saw "Prex / Mercado Pago pagan rendimiento" and wonders whether moving the dollars to pesos to earn it pays, once both exchanges are counted. Task: enter dollars, horizon, where the pesos yield, where they change; read what comes back in US$ and $, the break-even dollar and how long the yield takes to pay the spread. Proof: live Prex/BROU/best-casa quotes from the site's API; yield facts from `app/utils/yieldAccounts.ts` (neither issuer publishes a rate; default is the BCU policy rate, labelled as such). Constraints: no invented rates, informational only, light-first, both themes, 400px phones.

## Direction contract

THESIS: The round trip is the interface: three stations (sell dollars, pesos yield, buy dollars back) with the spread drawn as the toll the yield has to pay off. Refuses the category default of a form on the left and a big-number result card on the right.

OWN-WORLD: Cambio Uruguay's established world (DESIGN.md): paper canvas, white surfaces, Ink Blue links, Action Blue selection, Amber Deep for the toll, Light Success for net gain, Light Error for loss, Open Sans with tabular numerals, radii 8/12/16. Ornament is the banknote-vignette engraving: three new station vignettes (counter with notes and bell; olive sapling growing from coins beside an hourglass; wallet with notes tucked back) printed in engraving ink.

STORY: The visitor sees their own dollars become pesos, grow, and come back, and learns in one line whether the trip pays: "volvés con US$ X". They believe it because every number shows the quote it used and its freshness. They act: try another horizon, product, venue or dollar scenario.

FIRST VIEWPORT: Breadcrumb, H1 question, one lead line. A single input strip (dollars, horizon chips, product segmented control, exchange venue segmented control). Below it the trip: three station cells joined by arrows, each with vignette, label, big tabular amount and the rate used; under the stations the toll bar (amber share = spread, green/orange remainder = net, with the recovery point marked). The verdict sits right of the trip on desktop (dark navy slab, sentence plus ledger rows), below on phones. Dollar-scenario chips directly under the toll bar.

FORM: Ida y vuelta, position 3 on my ordered list (dealt lead). seed:3e594c7f7b7c1d79

Signature interaction: changing horizon or scenario re-flows the toll bar; the recovery marker slides along it and the station figures roll to their new values.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
