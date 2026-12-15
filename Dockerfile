FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY src ./src
COPY public ./public
# Docker hosts this application at /, independently of the Pages build.
RUN npm run build

FROM nginx:stable-alpine AS runtime
RUN apk add --no-cache jq
COPY deploy/40-imagecoder-config.sh /docker-entrypoint.d/40-imagecoder-config.sh
RUN chmod +x /docker-entrypoint.d/40-imagecoder-config.sh
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/healthz || exit 1
