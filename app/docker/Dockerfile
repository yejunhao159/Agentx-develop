# AgentX Application - Multi-stage Docker Build
# Stage 1: Build
FROM node:20-alpine AS builder

# Install pnpm
RUN corepack enable && corepack prepare pnpm@10.15.1 --activate

# Set working directory
WORKDIR /app

# Copy workspace configuration
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json turbo.json ./

# Copy package manifests for dependency resolution
COPY packages/agentx-types/package.json packages/agentx-types/
COPY packages/agentx-adk/package.json packages/agentx-adk/
COPY packages/agentx-logger/package.json packages/agentx-logger/
COPY packages/agentx-engine/package.json packages/agentx-engine/
COPY packages/agentx-agent/package.json packages/agentx-agent/
COPY packages/agentx/package.json packages/agentx/
COPY packages/agentx-claude/package.json packages/agentx-claude/
COPY packages/agentx-ui/package.json packages/agentx-ui/
COPY app/shared/package.json app/shared/
COPY app/server/package.json app/server/
COPY app/web/package.json app/web/

# Install dependencies (including dev dependencies for build)
RUN pnpm install --frozen-lockfile

# Copy all source files
COPY packages/ packages/
COPY app/ app/

# Build packages and app
RUN pnpm build --filter=@deepractice-ai/agentx-app-server --filter=@deepractice-ai/agentx-app-web

# Stage 2: Production
FROM node:20-alpine AS production

# Install pnpm and SQLite tools
RUN corepack enable && corepack prepare pnpm@10.15.1 --activate

# Set working directory
WORKDIR /app

# Copy workspace configuration
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./

# Copy built packages
COPY --from=builder /app/packages/agentx-types/dist packages/agentx-types/dist
COPY --from=builder /app/packages/agentx-types/package.json packages/agentx-types/
COPY --from=builder /app/packages/agentx-adk/dist packages/agentx-adk/dist
COPY --from=builder /app/packages/agentx-adk/package.json packages/agentx-adk/
COPY --from=builder /app/packages/agentx-logger/dist packages/agentx-logger/dist
COPY --from=builder /app/packages/agentx-logger/package.json packages/agentx-logger/
COPY --from=builder /app/packages/agentx-engine/dist packages/agentx-engine/dist
COPY --from=builder /app/packages/agentx-engine/package.json packages/agentx-engine/
COPY --from=builder /app/packages/agentx-agent/dist packages/agentx-agent/dist
COPY --from=builder /app/packages/agentx-agent/package.json packages/agentx-agent/
COPY --from=builder /app/packages/agentx/dist packages/agentx/dist
COPY --from=builder /app/packages/agentx/package.json packages/agentx/
COPY --from=builder /app/packages/agentx-claude/dist packages/agentx-claude/dist
COPY --from=builder /app/packages/agentx-claude/package.json packages/agentx-claude/

# Copy app builds
COPY --from=builder /app/app/shared/dist app/shared/dist
COPY --from=builder /app/app/shared/package.json app/shared/
COPY --from=builder /app/app/server/dist app/server/dist
COPY --from=builder /app/app/server/package.json app/server/
COPY --from=builder /app/app/web/dist app/web/dist

# Install production dependencies only
RUN pnpm install --prod --frozen-lockfile

# Create data directory for SQLite
RUN mkdir -p /app/app/server/data

# Set environment variables
ENV NODE_ENV=production
ENV PORT=5200
ENV DATABASE_PATH=/app/app/server/data/app.db

# Expose port
EXPOSE 5200

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:5200/health || exit 1

# Start server
WORKDIR /app/app/server
CMD ["node", "dist/index.js"]
