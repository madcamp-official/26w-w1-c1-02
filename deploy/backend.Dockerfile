FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json eslint.config.js ./
COPY src ./src
USER node
EXPOSE 3000
CMD ["npm", "run", "dev"]
