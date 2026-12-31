FROM node:24-alpine
WORKDIR /opt/lab
COPY app app
COPY ops ops
COPY web web
RUN mkdir -p /data/logs /data/ops && chown -R node:node /data
USER node
ENV LOG_DIR=/data/logs
EXPOSE 8080 8090
CMD ["node","app/server.mjs"]
