# Flag Control web app: builds the React frontend, bundles CyberChef for offline use, runs the Node server.

# ---- 1. frontend build ----
FROM node:24-bookworm-slim AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY vite.config.js ./
COPY web ./web
RUN npm run build

# ---- 2. CyberChef (latest release, or pin with --build-arg CYBERCHEF_VERSION=v10.19.4) ----
FROM alpine:3.20 AS cyberchef
ARG CYBERCHEF_VERSION=latest
RUN apk add --no-cache curl unzip jq ca-certificates
RUN set -eu; \
    if [ "$CYBERCHEF_VERSION" = "latest" ]; then api=https://api.github.com/repos/gchq/CyberChef/releases/latest; \
    else api=https://api.github.com/repos/gchq/CyberChef/releases/tags/$CYBERCHEF_VERSION; fi; \
    curl -fsSL -H 'User-Agent: ctf-hub' "$api" -o /tmp/rel.json; \
    tag=$(jq -r .tag_name /tmp/rel.json); \
    url=$(jq -r '[.assets[] | select(.name | endswith(".zip"))][0].browser_download_url' /tmp/rel.json); \
    test -n "$url" && test "$url" != null; \
    curl -fsSL "$url" -o /tmp/cc.zip; \
    mkdir /cyberchef; unzip -q /tmp/cc.zip -d /cyberchef; \
    html=$(ls /cyberchef | grep -E '^CyberChef.*\.html$' | head -n1); \
    mv "/cyberchef/$html" /cyberchef/index.html; \
    echo "$tag" > /cyberchef/VERSION

# ---- 3. runtime ----
FROM node:24-bookworm-slim
ENV NODE_ENV=production DATA_DIR=/data PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
# Headless Chromium (and its system libraries) for the one-time link archive.
RUN npx playwright-core install --with-deps chromium && rm -rf /var/lib/apt/lists/*
COPY server ./server
COPY --from=build /src/dist ./dist
COPY --from=cyberchef /cyberchef ./cyberchef
RUN mkdir -p /data
VOLUME /data
EXPOSE 8080
CMD ["node", "server/index.js"]
