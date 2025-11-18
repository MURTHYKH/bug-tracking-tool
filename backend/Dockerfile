# Use Node.js LTS
FROM node:18-alpine

# Create app directory
WORKDIR /usr/src/app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install --production

# Copy app source
COPY . .

# Create data directory for SQLite
RUN mkdir -p /data

# Expose the app port
EXPOSE 5000

# Start the application
CMD ["node", "server.js"]
