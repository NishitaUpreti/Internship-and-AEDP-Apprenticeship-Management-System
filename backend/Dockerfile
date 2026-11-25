# ==============================================================================
# WorkLedger Backend — Production Multi-stage Dockerfile
# ==============================================================================

FROM node:20-alpine AS production

WORKDIR /app

# Install security updates & dumb-init for proper PID 1 signal forwarding
RUN apk add --no-cache dumb-init

# Copy package manifests
COPY package*.json ./

# Install production dependencies only
RUN npm ci --omit=dev

# Copy application source
COPY . .

# Set production environment
ENV NODE_ENV=production
ENV PORT=5000

# Non-root user execution for container hardening
USER node

EXPOSE 5000

# Use dumb-init to properly handle SIGTERM and SIGINT for graceful shutdown
ENTRYPOINT ["/usr/bin/dumb-init", "--"]
CMD ["node", "server.js"]
