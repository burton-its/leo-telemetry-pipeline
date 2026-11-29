FROM node:22-slim AS globe
WORKDIR /app
COPY globe-tracker/package.json globe-tracker/package-lock.json ./
RUN npm ci
COPY globe-tracker/ .
ARG VITE_CESIUM_ION_TOKEN
ENV VITE_CESIUM_ION_TOKEN=${VITE_CESIUM_ION_TOKEN}
RUN npm run build

FROM node:22-slim AS dashboard
WORKDIR /app
COPY dashboard/package*.json ./
RUN npm install --no-audit --no-fund
COPY dashboard/ .
RUN npm run build

FROM nginx:1.27-alpine
COPY globe-tracker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=dashboard /app/dist /usr/share/nginx/html
COPY --from=globe /app/dist /usr/share/nginx/html/globe
EXPOSE 80
