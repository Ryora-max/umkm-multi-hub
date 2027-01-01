#!/bin/sh
set -eu

mkdir -p /data /app/uploads
npx prisma db push --skip-generate

exec npm start
