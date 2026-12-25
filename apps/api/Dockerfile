# Build from the project's top folder:  docker build -f apps/api/Dockerfile -t muss-kuba-api .
FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/core packages/core
COPY apps/api apps/api
COPY apps/mobile/package.json apps/mobile/package.json
RUN npm ci --omit=dev --workspace @musskuba/api --no-audit --no-fund
USER node
ENV NODE_ENV=production
EXPOSE 8787
CMD ["node", "apps/api/src/server.ts"]
