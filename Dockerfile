# syntax=docker/dockerfile:1.7
# ─── Build stage ────────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
# Cache mount — npm cache qatlamlar orasida saqlanadi, keyingi buildlarda
# paketlar internetdan qayta yuklanmaydi
RUN --mount=type=cache,target=/root/.npm \
    npm ci --legacy-peer-deps

COPY . .

# Build vaqtida backend URL kerak
ARG NEXT_PUBLIC_API_URL=http://localhost:5001/api/v1
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_MAPBOX_TOKEN
ENV NEXT_PUBLIC_MAPBOX_TOKEN=$NEXT_PUBLIC_MAPBOX_TOKEN
# Marketing (FAZA 4) — GTM/Meta Pixel, berilmasa TrackingScripts hech narsa ulamaydi
ARG NEXT_PUBLIC_GTM_ID
ENV NEXT_PUBLIC_GTM_ID=$NEXT_PUBLIC_GTM_ID
ARG NEXT_PUBLIC_META_PIXEL_ID
ENV NEXT_PUBLIC_META_PIXEL_ID=$NEXT_PUBLIC_META_PIXEL_ID
# Sentry (Faza 3) — berilmasa Sentry umuman ishga tushmaydi (xavfsiz standart)
ARG NEXT_PUBLIC_SENTRY_DSN
ENV NEXT_PUBLIC_SENTRY_DSN=$NEXT_PUBLIC_SENTRY_DSN
ARG NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN
ENV NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN=$NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN
ARG NEXT_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com
ENV NEXT_PUBLIC_POSTHOG_HOST=$NEXT_PUBLIC_POSTHOG_HOST
ARG SENTRY_ORG
ARG SENTRY_PROJECT
ENV SENTRY_ORG=$SENTRY_ORG
ENV SENTRY_PROJECT=$SENTRY_PROJECT
# SENTRY_AUTH_TOKEN ENV sifatida saqlanmaydi (image konfiguratsiyasida
# qolardi). Afzal yo'l — BuildKit secret:
#   docker build --secret id=sentry_auth_token,env=SENTRY_AUTH_TOKEN ...
# Orqaga moslik: build-arg ham qabul qilinadi, lekin faqat shu RUN ichida.
ARG SENTRY_AUTH_TOKEN
# PostHog source map yuklash — POSTHOG_API_KEY (personal API key) xuddi
# SENTRY_AUTH_TOKEN kabi faqat build RUN ichida; berilmasa yuklash o'chiq.
ARG POSTHOG_PROJECT_ID=807232
ENV POSTHOG_PROJECT_ID=$POSTHOG_PROJECT_ID
ARG POSTHOG_API_KEY
# Reliz versiyasi (git SHA) — deploy.sh beradi; .git image'ga ko'chirilmaydi
ARG POSTHOG_RELEASE_VERSION
ENV POSTHOG_RELEASE_VERSION=$POSTHOG_RELEASE_VERSION

RUN --mount=type=secret,id=sentry_auth_token,required=false \
    --mount=type=secret,id=posthog_api_key,required=false \
    if [ -s /run/secrets/sentry_auth_token ]; then \
      SENTRY_AUTH_TOKEN="$(cat /run/secrets/sentry_auth_token)"; \
    fi; \
    if [ -s /run/secrets/posthog_api_key ]; then \
      POSTHOG_API_KEY="$(cat /run/secrets/posthog_api_key)"; \
    fi; \
    SENTRY_AUTH_TOKEN="$SENTRY_AUTH_TOKEN" POSTHOG_API_KEY="$POSTHOG_API_KEY" npm run build

# devDependencies'ni endi kerak emas — tarmoqsiz, tez tozalash
# (alohida "npm ci --omit=dev" bosqichidan ancha tezroq)
RUN npm prune --omit=dev --legacy-peer-deps

# ─── Production stage ────────────────────────────────────────────────────────
FROM node:20-alpine AS production

WORKDIR /app

ENV NODE_ENV=production

# Foydalanuvchini OLDIN yaratamiz — shunda COPY --chown to'g'ridan-to'g'ri
# to'g'ri egalik bilan ko'chiradi, alohida "chown -R" kerak bo'lmaydi
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

COPY --chown=appuser:appgroup --from=builder /app/node_modules ./node_modules
COPY --chown=appuser:appgroup --from=builder /app/package*.json ./
COPY --chown=appuser:appgroup --from=builder /app/.next ./.next
COPY --chown=appuser:appgroup --from=builder /app/public ./public
COPY --chown=appuser:appgroup --from=builder /app/next.config.mjs ./

USER appuser

EXPOSE 5000

CMD ["npx", "next", "start", "-p", "5000"]
