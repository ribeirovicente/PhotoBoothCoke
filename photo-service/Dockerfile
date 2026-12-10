FROM node:22-alpine

WORKDIR /app
COPY photo-service/package.json ./package.json
COPY photo-service/server.mjs ./server.mjs

ENV NODE_ENV=production
ENV PORT=3000
ENV PHOTO_STORAGE_DIR=/data/photos

RUN mkdir -p /data/photos
VOLUME ["/data/photos"]
EXPOSE 3000

CMD ["npm", "start"]
