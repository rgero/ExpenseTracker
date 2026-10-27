# ---------- BUILD ----------
FROM node:24-slim AS build

WORKDIR /expensetracker

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# ---------- SERVE ----------
FROM node:24-alpine AS serve

USER node

WORKDIR /home/node/app

COPY --from=build /expensetracker/dist ./dist
COPY --from=build /expensetracker/serve.json ./dist/serve.json

EXPOSE 8475

CMD ["npx", "serve", "-s", "dist", "-l", "8475"]