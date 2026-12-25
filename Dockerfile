FROM node:24-alpine AS packages
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

FROM packages AS build
RUN npm ci --no-audit --no-fund
COPY apps apps

FROM build AS build-api
RUN npm run build -w api

FROM build AS build-web
# Next.js stores this address in the build, for requests that go from the browser to the API.
ARG API_URL=http://api:4010
ENV API_URL=$API_URL STANDALONE=1
RUN npm run build -w web

FROM packages AS api
ENV NODE_ENV=production
RUN npm ci -w api --omit=dev --no-audit --no-fund && npm cache clean --force
COPY apps/api/drizzle apps/api/drizzle
COPY --from=build-api /app/apps/api/dist apps/api/dist
WORKDIR /app/apps/api
USER node
CMD ["node", "dist/main.js"]

FROM node:24-alpine AS web
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3010 API_URL=http://api:4010
COPY --from=build-web /app/apps/web/.next/standalone ./
COPY --from=build-web /app/apps/web/.next/static apps/web/.next/static
USER node
CMD ["node", "apps/web/server.js"]
