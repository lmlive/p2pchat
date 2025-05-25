
# Stage 1: Build
FROM node:18-alpine AS builder
WORKDIR /app

# Install pnpm for potentially faster installs if lock file is pnpm, otherwise stick to npm
# RUN npm install -g pnpm

COPY package.json ./
# If you have a package-lock.json, copy it too for reproducible installs
COPY package-lock.json ./
# Or if using pnpm and have pnpm-lock.yaml
# COPY pnpm-lock.yaml ./

# Install dependencies - use pnpm if available and lock file exists, else npm
# RUN if [ -f pnpm-lock.yaml ]; then pnpm install --frozen-lockfile; else npm install --frozen-lockfile; fi
RUN npm install --frozen-lockfile

COPY . .

# Build the Next.js application
# RUN if [ -f pnpm-lock.yaml ]; then pnpm run build; else npm run build; fi
RUN npm run build

# Stage 2: Production
FROM node:18-alpine
WORKDIR /app

ENV NODE_ENV production
# Consider running as a non-root user for security
# RUN addgroup -S appgroup && adduser -S appuser -G appgroup
# USER appuser

# Copy built assets from the builder stage
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json

# Expose the port the app runs on
EXPOSE 3000

# Command to run the application
# CMD ["pnpm", "start"] or CMD ["npm", "start"]
CMD ["npm", "start"]
