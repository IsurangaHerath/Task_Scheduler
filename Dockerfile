# Stage 1: build the React client
FROM node:20-alpine AS client-build
WORKDIR /build/client
COPY client/package*.json ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi
COPY client/ ./
RUN npm run build

# Stage 2: server + PostgreSQL in one image
FROM node:20-alpine
RUN apk add --no-cache postgresql postgresql-contrib supervisor su-exec tini

WORKDIR /app/server
COPY server/package*.json ./
RUN if [ -f package-lock.json ]; then npm ci --omit=dev; else npm install --omit=dev; fi
COPY server/ ./

COPY --from=client-build /build/client/dist /app/client/dist
COPY docker/ /app/docker/
RUN sed -i 's/\r$//' /app/docker/entrypoint.sh /app/docker/supervisord.conf \
 && chmod +x /app/docker/entrypoint.sh \
 && mkdir -p /run/postgresql /var/lib/postgresql/data \
 && chown -R postgres:postgres /run/postgresql /var/lib/postgresql

ENV NODE_ENV=production \
    PORT=5000 \
    PGDATA=/var/lib/postgresql/data

EXPOSE 5000 5432
VOLUME ["/var/lib/postgresql/data"]

ENTRYPOINT ["/sbin/tini", "--", "/app/docker/entrypoint.sh"]
