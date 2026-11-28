FROM node:22-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --chown=node:node public ./public
COPY --chown=node:node src ./src
COPY --chown=node:node scripts ./scripts
COPY --chown=node:node database ./database
RUN mkdir /app/storage && chown node:node /app/storage
USER node
ENV NODE_ENV=production PORT=3000 UPLOAD_DIR=/app/storage
EXPOSE 3000
CMD ["node", "src/server.js"]
