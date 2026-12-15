# Split the port mappings

Remove all seven `ports:` blocks from `docker-compose.yml`. Create `docker-compose.ports.yml` with a header comment (opt-in, not loaded automatically, how to pass both `-f` files, why tests use only the base file) and these mappings:

```yaml
services:
  ward_mysql:
    ports:
      - 127.0.0.1:${WARD_MYSQL_HOST_PORT:-3306}:3306
  ward_app:
    ports:
      - 127.0.0.1:3030:8080
  ward_prod_app:
    ports:
      - 127.0.0.1:3030:8080
  ward_fe:
    ports:
      - 127.0.0.1:3010:8080
  ward_proxy:
    ports:
      - 127.0.0.1:3000:80
  ward_navi:
    ports:
      - 127.0.0.1:3100:3000
  ward_phpmyadmin:
    ports:
      - 127.0.0.1:3050:80
```

In the `Makefile`, add `COMPOSE_PORTS=-f docker-compose.yml -f docker-compose.ports.yml` and use it only in `dev-up`: `docker-compose $(COMPOSE_PORTS) up $(PROJECT)_proxy $(PROJECT)_app $(PROJECT)_fe`. `setup`, `dev` and `tests` stay on the base file.

In `.env.dev.sample`, keep `WARD_MYSQL_PORT=3306` with a comment saying it is the in-network port and must stay `3306` in the dev stack, and add `WARD_MYSQL_HOST_PORT=3306` with a comment saying it is the host-side port, used only by `docker-compose.ports.yml`.

## Files to Change
- `docker-compose.yml` — remove every `ports:` block
- `docker-compose.ports.yml` — new file with the mappings
- `Makefile` — load both files in `dev-up`
- `.env.dev.sample` — add `WARD_MYSQL_HOST_PORT`, clarify `WARD_MYSQL_PORT`
