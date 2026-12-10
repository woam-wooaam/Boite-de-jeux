# Relais en ligne de La Boîte à Jeux (+ version web du jeu)
# Construit depuis la racine du dépôt :  docker build -f server/Dockerfile .
FROM node:20-alpine
WORKDIR /srv
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY server/relay.js ./
COPY app/src/main/assets/www ./www
ENV PORT=8080 WWW=/srv/www NODE_ENV=production
EXPOSE 8080
USER node
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:8080/sante || exit 1
CMD ["node", "relay.js"]
