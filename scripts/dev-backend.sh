#!/usr/bin/env bash
# Local dev database: MariaDB on :3307, loaded from db/schema.sql + db/seed.sql. Stop: scripts/dev-backend.sh stop
set -euo pipefail
cd "$(dirname "$0")/.."
docker rm -f shop-db >/dev/null 2>&1 || true
[ "${1:-}" = stop ] && exit
docker run -d --name shop-db -p 3307:3306 -e MARIADB_ROOT_PASSWORD=root -e MARIADB_DATABASE=shop \
  -v "$PWD/db/schema.sql:/docker-entrypoint-initdb.d/1-schema.sql:ro" \
  -v "$PWD/db/seed.sql:/docker-entrypoint-initdb.d/2-seed.sql:ro" mariadb:10.11 >/dev/null
echo "MariaDB starting on 127.0.0.1:3307 (db shop, root/root). Then: cd server && npm run dev"
