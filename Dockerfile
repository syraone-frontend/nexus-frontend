# Build stage: install deps, bake VITE_* env vars, produce dist/
FROM node:24-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Vite bakes these into the bundle at build time.
# Default is the same-origin path used by the prod nginx reverse-proxy;
# CI passes the same value explicitly. Local Vite dev reads .env / .env.local
# and does not flow through this Dockerfile.
ARG VITE_API_URL=/api/v1
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ENV VITE_API_URL=$VITE_API_URL \
    VITE_SUPABASE_URL=$VITE_SUPABASE_URL \
    VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY

RUN npm run build

# Serve stage: tiny nginx serving dist/ with SPA fallback.
# `apk upgrade` pulls the latest patched OS packages from Alpine's own
# repository on every build, so a cached nginx:alpine layer doesn't ship us
# with stale brotli-libs / curl / libexpat / nginx-mainline / pcre2 CVEs that
# the Trivy gate blocks on. Adds <5s to the build.
FROM nginx:alpine
RUN apk --no-cache upgrade \
 && rm -rf /var/cache/apk/*
COPY --from=build /app/dist /usr/share/nginx/html
COPY docker-nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
