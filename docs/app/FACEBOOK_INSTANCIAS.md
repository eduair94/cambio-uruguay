# Facebook Marketplace: más de un navegador de perfil

Los lectores de Marketplace (alquileres, autos, sillas, equipar, movilidad, computadoras,
armadores) se enganchan por CDP a un Chrome con sesión iniciada que corre en el VPS. Desde el
2026-11-30 pueden usar más de uno. Código: `classes/facebook/instances.ts`.

## Qué pasaba (medido el 2026-11-30)

El pedido fue arreglar el error «el navegador de Facebook estaba ocupado por otra lectura» de la
corrida horaria de autos. Lo que se encontró en los logs de pm2 de dos días:

- **El candado funcionaba como fue diseñado.** No había procesos colgados. De las 24 horarias de
  autos del 29/11, 19 leyeron Facebook, 4 lo encontraron ocupado y 1 se salteó por la diaria.
- **Siempre choca con una corrida DIARIA, nunca con otra horaria.** Una diaria tiene el perfil
  entre una y tres horas (alquileres hasta 150 min, autos 115, equipar 75) y cada horaria espera
  10 minutos y desiste. Mover minutos de cron no lo arregla: la diaria cubre varias horarias.
- **El costo en datos de ese «ocupado» es casi nulo**: la horaria de autos lee el feed hasta 6
  horas atrás y la diaria cubre el resto.
- **Lo que sí cuesta avisos es otra cosa**: todo ese desplazamiento cae sobre UNA sesión, y
  Facebook la frena. La diaria de autos se corta en la lista 16 de 59 desde el 26/11 («Facebook
  dejó de cargar más resultados en dos listas seguidas») y los autos de Facebook identificados
  bajaron de 6.656 (27/11) a 1.445 (30/11). La de alquileres también se corta.

## Cómo quedó

| Instancia | pm2 | CDP | Salud | Candado |
|---|---|---|---|---|
| `primary` | `facebook_profile_browser` | `:9224` | `:9246/health` | `/tmp/cambio-facebook-profile.lock` |
| `backup-1` | `facebook_profile_browser_backup_1` | `:9226` | `:9247/health` | `…profile.lock-backup-1` |
| `backup-2` | `facebook_profile_browser_backup_2` | `:9227` | `:9248/health` | `…profile.lock-backup-2` |
| `backup-4` | `facebook_profile_browser_backup_4` | `:9229` | `:9251/health` | `…profile.lock-backup-4` |
| `backup-6` | `facebook_profile_browser_backup_6` | `:9231` | `:9253/health` | `…profile.lock-backup-6` |

Las tres últimas están desde el 2026-12-31. Ese día la principal cayó en un checkpoint y Facebook le
quitó Marketplace a `backup-1` (`/marketplace/ineligible`). Ningún directorio leyó Marketplace, aunque
`backup-6` podía. Una cuenta nueva del pool se agrega acá cuando `trustpilot` le saca `inReview`.

Todas ya corren en el VPS (las administra el proyecto `trustpilot`, no este repo).

- **Cada instancia tiene su propio candado**: dos jobs leen a la vez, uno por sesión.
- **Un lector toma la que esté libre**, empezando por la que prefiere su dueño. Autos y
  computadoras empiezan por el respaldo; alquileres, retail y armadores, por la principal. Así
  ninguna sesión carga con más de la mitad del desplazamiento.
- **Si la preferida está ocupada, toma la otra.** Recién si las dos siguen ocupadas después de la
  espera, se saltea Facebook en esa corrida, como antes.
- **Una instancia sin sesión nunca se elige.** La principal conserva su regla tolerante (`error` y
  `unknown` leen igual; ver `facebookSessionUsable`); un respaldo tiene que decir `valid`.
- **La pausa de 6 h de una sesión manda a los lectores a las otras, no los frena a todos.** Si todas las
  sesiones con salud `valid` están en pausa, se lee igual, primero con la que sale antes de la pausa
  (decisión del dueño, 2026-12-31, con el riesgo de bloqueo aceptado). Los lectores de grupos escriben
  como `backup-1` y respetan siempre su pausa.
- **Una pausa por login o checkpoint termina cuando la cuenta vuelve a entrar** (salud `valid` con un
  chequeo posterior a la pausa). Un bloqueo o una cuenta sin Marketplace cumplen las 6 h.
- Si la principal pierde la sesión y el respaldo la tiene, los lectores siguen por el respaldo.
- El log dice cuándo un lector va al respaldo: `[facebook] autos: leyendo con la sesión backup-1`.

## El respaldo tiene sesión desde el 1/12/2026

El 30/11 el respaldo contestaba `sessionStatus: "invalid"` (`FB_PROFILE_BROWSER_SESSION_MISSING`):
el Chrome corría, pero nadie había iniciado sesión en ese perfil, y todos los jobs se comportaban
como con un solo navegador. El 1/12 el dueño inició la sesión y, como estaba previsto, los jobs
empezaron a usarlo en la corrida siguiente, sin desplegar nada y sin tocar pm2. Visto ese día: salud
`valid`, y en el log de `currency-computadoras-hourly` «leyendo con la sesión backup-1», 657
tarjetas en 6 listas, ninguna frenada.

**Si el respaldo vuelve a decir `invalid`** (Facebook cierra sesiones), nada se rompe: los jobs
vuelven solos a la principal. Volver a iniciarla sólo lo puede hacer el dueño del sitio (usuario, contraseña y 2FA de Facebook no
pasan por ningún agente ni quedan en ningún archivo). El procedimiento está en el repo `trustpilot`
del VPS, `docs/FACEBOOK_PROFILE_PICTURE_API.md`, «Adding backup accounts»: detener el pm2 del
respaldo, abrir su perfil en un display temporal por VNC/noVNC a través de un túnel SSH, iniciar
sesión, cerrar Chrome y volver a arrancar el pm2. Para comprobarlo:

```bash
curl -s http://127.0.0.1:9247/health   # tiene que decir "sessionStatus":"valid"
```

**Conviene que sea OTRA cuenta de Facebook.** Es una inferencia, no una medición: la misma cuenta
abierta en dos perfiles probablemente comparta el freno, y además serían dos lecturas simultáneas
de una sola cuenta. Las URLs de Marketplace llevan la ciudad (`/marketplace/montevideo/…`), así que
la ubicación configurada en la cuenta nueva no cambia lo que se lee.

## ¿Y en otro servidor?

Se puede —`FB_PROFILE_BACKUPS` acepta cualquier par `cdp|salud`, por ejemplo un CDP de otra máquina
traído por túnel—, pero lo medido no lo justifica: una IP y un dispositivo nuevos suben el riesgo de
que Facebook pida verificación, y el respaldo del mismo VPS da lo mismo sin ese riesgo.

## Variables

| Variable | Por defecto | Para qué |
|---|---|---|
| `FB_PROFILE_BACKUPS` | los cuatro respaldos de la tabla | Respaldos, `cdp\|salud\|id` separados por coma (el `id` es opcional). `0` o vacío los apaga |
| `FB_PROFILE_PREFER_BACKUP` | `autos,currency-computadoras` | Dueños de candado (por prefijo) que empiezan por el respaldo |
| `FB_PROFILE_CDP_URL`, `FB_PROFILE_HEALTH_URL`, `FB_PROFILE_LOCK_DIR` | los de la principal | Como antes |

pm2 no relee el entorno de una app ya registrada: por eso los valores por defecto viven en el código
y no en `ecosystem.config.js`.

## De paso: autos ya no se cae un día entero por la cotización

Al revisar los logs apareció otra falla, más cara que el candado. `sync_autos.ts` necesita el dólar
para leer los avisos publicados en pesos (el 1,5 %) y abortaba si la API de cotizaciones no
contestaba. El 30/11 la API estuvo colgada seis horas: fallaron las siete horarias de 06:29 a 12:29
UTC y la diaria de las 07:43, o sea que ese día no hubo barrido de ninguna fuente. Ahora usa la
cotización de la última publicación si tiene 72 horas o menos (`classes/autos/rateFallback.ts`) y lo
avisa en el log; sin ninguna de las dos, sigue abortando.
