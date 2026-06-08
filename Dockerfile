# ---- Build Stage ----
FROM node:20-alpine AS builder

WORKDIR /app

# Install dependencies for better-sqlite3 native compilation
RUN apk add --no-cache python3 make g++

COPY package.json package-lock.json* ./
RUN npm ci

COPY . .

# Build Next.js for production
ENV NODE_ENV=production
RUN npm run build

# ---- Production Stage ----
FROM node:20-alpine AS runner

WORKDIR /app

# Install runtime deps for better-sqlite3
RUN apk add --no-cache python3 make g++

ENV NODE_ENV=production
ENV PORT=10000

# Copy package files and install production deps only
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev

# Copy built Next.js app
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public

# Copy server, source lib, and config
COPY server.js .
COPY next.config.mjs .
COPY jsconfig.json .
COPY src/lib ./src/lib

# Create persistent data directory
RUN mkdir -p /app/data

# Expose port
EXPOSE 10000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD wget -qO- http://localhost:10000/api/dashboard || exit 1

# Start the server
CMD ["node", "server.js"]
