FROM node:26

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

COPY server.js sample-event.json ./
COPY test ./test

EXPOSE 3000

CMD ["node", "--experimental-sqlite", "server.js"]
