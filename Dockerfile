FROM node:26

WORKDIR /app

EXPOSE 3000

CMD ["node", "--experimental-sqlite", "server.js"]