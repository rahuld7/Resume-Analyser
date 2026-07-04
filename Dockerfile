# Premium ATS Resume Optimizer - Dockerfile
FROM node:20-alpine

WORKDIR /app

# Install dependencies first (better layer caching)
COPY package*.json ./
RUN npm install

# Copy app source
COPY . .

ENV NODE_ENV=production
EXPOSE 3000

# Run the production server
CMD ["npm", "start"]
