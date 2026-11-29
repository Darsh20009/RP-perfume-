FROM node:20-alpine

WORKDIR /app

COPY package*.json ./

RUN npm ci --include=dev --no-audit --no-fund --progress=false \
    && test -x node_modules/.bin/tsx \
    && node_modules/.bin/tsx --version

COPY . .

RUN npm run build

ENV NODE_ENV=production
ENV PORT=5000

EXPOSE 5000

CMD ["npm", "start"]
