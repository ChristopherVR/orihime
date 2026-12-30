# The builder and the server use the same Node 24 image.
ARG NODE_IMAGE=node:24-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202
FROM ${NODE_IMAGE} AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --ignore-scripts
COPY index.html tsconfig.json vite.config.ts ./
COPY public ./public
COPY src ./src
COPY scripts/cast.ts scripts/pack.ts ./scripts/
COPY tools/audio ./tools/audio
# The Node server only imports ws. Dereference pnpm's link inside the build.
RUN pnpm build && cp -RL node_modules/ws /runtime-ws

FROM ${NODE_IMAGE}
WORKDIR /app
ENV NODE_ENV=production PORT=8787
COPY --from=build /app/package.json ./
COPY --from=build /runtime-ws ./node_modules/ws
COPY --from=build /app/src/server ./src/server
COPY --from=build /app/src/net ./src/net
COPY --from=build /app/src/sim ./src/sim
COPY --from=build /app/src/story ./src/story
COPY --from=build /app/dist ./dist
USER node
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s CMD ["node", "-e", "fetch('http://localhost:' + process.env.PORT + '/healthz').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "--experimental-strip-types", "src/server/main.ts"]
