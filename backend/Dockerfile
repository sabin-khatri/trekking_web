FROM node:20-alpine
ENV NODE_ENV=production
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev
COPY backend/ ./
COPY frontend/src/data/treks.js /app/frontend/src/data/treks.js
COPY frontend/src/config/images.js /app/frontend/src/config/images.js
USER node
EXPOSE 3001
CMD ["node", "index.js"]
