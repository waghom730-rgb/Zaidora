# The match server alone (not the game, not the save server). Build it from the top folder of the repository:
#   docker build -f match-server/Dockerfile .
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
# A host may hand NODE_ENV=production to the build as well; the bundler is needed all the same.
RUN npm ci --include=dev --no-audit --no-fund
COPY . .
RUN npm run match-server:build && npm prune --omit=dev --no-audit --no-fund

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production PORT=8790
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist-match/server.mjs ./dist-match/server.mjs
USER node
EXPOSE 8790
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD ["node", "-e", "fetch('http://127.0.0.1:'+process.env.PORT+'/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "dist-match/server.mjs"]
