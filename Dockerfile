
FROM node:22-bookworm-slim

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_DIR=/app/data

COPY package.json package-lock.json ./

RUN npm ci --omit=dev

COPY --chown=node:node app.js server.js ./
COPY --chown=node:node routes ./routes
COPY --chown=node:node services ./services
COPY --chown=node:node public ./public

RUN mkdir -p /app/data && \
    chown node:node /app/data

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s \
    --start-period=10s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:3000/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"

CMD ["node", "server.js"]

