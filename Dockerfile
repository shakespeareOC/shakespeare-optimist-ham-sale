FROM node:22-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
ENV NODE_ENV=production
RUN npm run build

ENV PORT=8080
ENV SQLITE_PATH=/tmp/ham-sale.db
EXPOSE 8080

CMD ["npm", "start"]
