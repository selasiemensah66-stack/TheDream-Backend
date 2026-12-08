FROM node:22-alpine

WORKDIR /app

# Install dependencies first (better layer caching)
COPY package*.json ./
RUN npm ci

# Copy Prisma schema AND config (Prisma 7 needs prisma.config.ts to run generate)
COPY prisma ./prisma/
COPY prisma.config.ts ./

# Generate Prisma client without needing a real DB connection
ENV DATABASE_URL="postgresql://dummy:dummy@localhost:5432/dummy"
RUN npx prisma generate

# Copy the rest of the app
COPY . .

EXPOSE 5000
CMD ["npm", "start"]