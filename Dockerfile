FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json .npmrc ./
RUN npm ci
COPY . .
RUN npm run build
USER node
CMD ["node","--import","tsx","server/main.ts"]
