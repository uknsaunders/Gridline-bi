# just_bi server: stores encrypted reports and serves the contents page.
# Build from the repo root:  docker build -t just_bi-server .
FROM node:22-alpine
WORKDIR /srv/justbi
COPY server/server.js server/package.json ./
COPY app/js/jbcrypto.js ./jbcrypto.js
COPY just_bi.html ./public/just_bi.html
RUN mkdir -p /data && chown node:node /data
ENV NODE_ENV=production DATA_DIR=/data PORT=8787
VOLUME /data
EXPOSE 8787
USER node
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8787/health || exit 1
CMD ["node", "server.js"]
