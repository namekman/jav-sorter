# ---------- Build stage ----------
FROM node:24-bookworm-slim AS build

WORKDIR /app
COPY package*.json ./
RUN npm ci

COPY ./public ./public
COPY ./src ./src
COPY ./docker ./config
COPY vite.config.ts .
COPY tsconfig.json .

RUN npm run build

# ---------- Runtime stage ----------
# The Nitro bundle in .output carries almost everything it needs
# (traced node_modules included). Only the packages the build marks as
# rollup externals, plus the Blood Browser launcher, have to be copied
# from the build stage's node_modules.
FROM node:24-bookworm-slim

# Blood Browser is a single glibc binary with no Chromium inside. It
# does need fonts, including CJK, or Japanese pages render with
# missing glyphs.
RUN apt-get update && apt-get install -y --no-install-recommends \
        ca-certificates \
        fonts-liberation \
        fonts-noto-cjk \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Version comes from package.json at publish time:
#   docker build --build-arg VERSION=$(node -p "require('./package.json').version") ...
ARG VERSION=dev
LABEL org.opencontainers.image.version=$VERSION
LABEL org.opencontainers.image.title="jav-sorter"

COPY --from=build /app/.output ./.output
COPY --from=build /app/config ./config
# The actress database lives in config/ so a mounted config volume can
# override it without rebuilding the image.
COPY config/jvThumbs.csv ./config/jvThumbs.csv

# sqlite3 / mariadb (rollup externals) and their runtime dependencies.
COPY --from=build /app/node_modules/sqlite3 ./node_modules/sqlite3
COPY --from=build /app/node_modules/bindings ./node_modules/bindings
COPY --from=build /app/node_modules/file-uri-to-path ./node_modules/file-uri-to-path
COPY --from=build /app/node_modules/node-addon-api ./node_modules/node-addon-api
COPY --from=build /app/node_modules/mariadb ./node_modules/mariadb
COPY --from=build /app/node_modules/denque ./node_modules/denque
COPY --from=build /app/node_modules/iconv-lite ./node_modules/iconv-lite
COPY --from=build /app/node_modules/safer-buffer ./node_modules/safer-buffer
COPY --from=build /app/node_modules/lru-cache ./node_modules/lru-cache

# Blood Browser command (launcher + platform binary package).
COPY --from=build /app/node_modules/@context-dot-dev ./node_modules/@context-dot-dev

RUN mkdir -p ./config/db

ENV NODE_ENV=production
ENV PORT=3000

# The app talks to Blood Browser over CDP on loopback; never publish 9222.
ENV BLOOD_BROWSER_CDP_URL=http://127.0.0.1:9222

EXPOSE 3000
# Production socket.io port (see src/server/socket-plugin.ts; SOCKET_PORT
# overrides it, and the client must be built with the same value)
EXPOSE 3001

CMD ["sh", "-c", "node node_modules/@context-dot-dev/blood-browser/launcher.cjs serve --cdp --port 9222 & exec node .output/server/index.mjs"]
