# Builds the site, then ships it with Chromium for rendering. Needs about 2 GB of memory to render.
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && rm -rf .next/cache

FROM node:22-bookworm-slim
ENV NODE_ENV=production
# What Chromium needs (https://www.remotion.dev/docs/docker), and fonts for names in any script and emoji.
RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    ca-certificates libnss3 libdbus-1-3 libatk1.0-0 libgbm-dev libasound2 libxrandr2 libxkbcommon-dev \
    libxfixes3 libxcomposite1 libxdamage1 libatk-bridge2.0-0 libpango-1.0-0 libcairo2 libcups2 \
    fonts-noto-core fonts-noto-cjk fonts-noto-color-emoji \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
RUN chown node:node /app
USER node
COPY --chown=node:node package.json package-lock.json ./
# Then fetch the Chromium that this version of Remotion is tested with.
RUN npm ci --omit=dev \
  && node -e "import('@remotion/renderer').then(({ ensureBrowser }) => ensureBrowser())"
COPY --chown=node:node --from=build /app/.next ./.next
# The renderer bundles the video from its source, so that ships too.
COPY --chown=node:node next.config.ts tsconfig.json ./
COPY --chown=node:node public ./public
COPY --chown=node:node src ./src
# Finished videos land here; mount a volume to keep them between deploys.
RUN mkdir -p .cache/renders
EXPOSE 3000
CMD ["npm", "start"]
