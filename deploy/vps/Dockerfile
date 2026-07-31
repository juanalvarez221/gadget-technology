# syntax=docker/dockerfile:1

# Imagen de producción de la tienda Next.js para el VPS Hostinger.
# Postgres (datos + auth) corre en un contenedor aparte (ver docker-compose.yml),
# en red interna, y la app se conecta vía DATABASE_URL en runtime.

# --- Etapa 1: instalar dependencias npm ---
FROM node:20.19-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# --- Etapa 2: compilar Next.js (output standalone) ---
FROM node:20.19-bookworm-slim AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Solo variables públicas en build. Los secretos (DATABASE_URL, etc.) entran
# en runtime vía .env — nunca se embeben en el bundle del cliente.
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_WOMPI_PUBLIC_KEY
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_WOMPI_PUBLIC_KEY=$NEXT_PUBLIC_WOMPI_PUBLIC_KEY \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# --- Etapa 3: runtime mínimo (usuario no-root) ---
FROM node:20.19-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs nextjs
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=45s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health/live').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
