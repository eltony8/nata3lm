# Images from one build (ADR-010):
#   docker build --target app    -t nata3lm-app .     → Next.js standalone server on :3000 (smallest)
#   docker build --target worker -t nata3lm-worker .  → pg-boss jobs + `pnpm db:migrate`
#   docker build                 -t nata3lm .         → default "runtime": migrate, then serve on $PORT
#     (one image for hosts that build from source without a target, e.g. Ghaymah; run the
#      worker from the same image with the start command `pnpm worker`)
# Env vars come from the host (never baked in). See docs/DEPLOY.md.

FROM node:24-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY . .
ARG GIT_SHA=dev
ENV GIT_SHA=$GIT_SHA NEXT_TELEMETRY_DISABLED=1
# The build prerenders public pages; without a reachable DB they fall back and refresh at runtime.
RUN pnpm build

FROM node:24-alpine AS app
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup -S app && adduser -S app -G app
# Standalone output keeps the repo layout: the server is frontend/server.js.
COPY --from=build --chown=app:app /app/frontend/.next/standalone ./
COPY --from=build --chown=app:app /app/frontend/.next/static ./frontend/.next/static
COPY --from=build --chown=app:app /app/frontend/public ./frontend/public
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "frontend/server.js"]

FROM deps AS worker
ENV NODE_ENV=production
COPY . .
RUN addgroup -S app && adduser -S app -G app && chown -R app:app /app
USER app
# Run migrations first, then the job loop. One worker is enough at our size; more are safe (pg-boss locks).
CMD ["sh", "-c", "pnpm db:migrate && pnpm worker"]

# Default stage: everything installed and built; runs migrations, then the site.
FROM build AS runtime
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=8080 HOSTNAME=0.0.0.0
EXPOSE 8080
CMD ["sh", "-c", "pnpm db:migrate && pnpm exec next start frontend -H 0.0.0.0 -p ${PORT}"]
