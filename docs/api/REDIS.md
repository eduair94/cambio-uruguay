# El Redis de la API

La API guarda en Redis la caché de respuestas, los contadores de límite y el medidor de uso
(`docs/api/API_KEYS.md`). Va a usar un Redis propio, en el mismo
servidor. **Hoy el contenedor sólo se levanta: la API sigue en `REDIS_URL` hasta el PR que la pasa.**

## Por qué uno propio

- Hasta el 23/12/2026 usaba el de otro servidor, por internet. Ese camino pierde paquetes en algunas
  conexiones y en otras no: de 80 abiertas a la vez, 6 tuvieron pausas de hasta 3,4 s y 74 ninguna.
  Una conexión muerta dejó la API 15 minutos sin contestar.
- El Redis compartido del servidor de la API (`redis-104`) está lleno, desaloja claves y no guarda
  nada en disco. El medidor de uso no puede vivir ahí.

## Qué corre

| | |
|---|---|
| Contenedor | `cambio-redis`, definido en `ops/redis/compose.yml` |
| Quién lo levanta | `scripts/ensure-redis.sh`, en cada deploy del backend |
| Entrada | sólo el socket `/opt/cambio-redis/run/redis.sock`; sin puerto, sin red y sin clave |
| Datos | `/opt/cambio-redis/data/dump.rdb`, cada 5 minutos y al cerrar |
| Memoria | tope de 256 MB; si se llena se va primero lo que vence antes, no el medidor |

## Mirarlo

```bash
docker exec cambio-redis redis-cli -s /run/cambio-redis/redis.sock info memory
docker logs --tail 50 cambio-redis
```

## Si algo falla

- Contenedor caído: la API sigue sin caché, lee de Mongo y no mide ni limita. Docker lo reinicia solo.
- Un cambio en `ops/redis/compose.yml` recrea el contenedor en el deploy siguiente: un par de segundos
  sin caché, con los datos guardados al cerrar.
- `redis-104` es de otros proyectos. No reiniciarlo: no guarda en disco y los vacía a todos.
