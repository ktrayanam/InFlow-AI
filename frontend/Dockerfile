# Build stage
FROM node:18-alpine

WORKDIR /app

# Copy package files and install dependencies
COPY package*.json ./
RUN npm install

# Copy the rest of the code
COPY . .

# Expose the Vite port
EXPOSE 5173

# Run the app in dev mode (use 'npm run build' for production)
CMD ["npm", "run", "dev", "--", "--host"]