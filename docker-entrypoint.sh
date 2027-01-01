#!/bin/sh
set -eu

mkdir -p /data /app/uploads
npx prisma db push --skip-generate

if [ "${SEED_DEMO:-false}" = "true" ]; then
  npm run seed
fi

exec npm start
