# syntax=docker/dockerfile:1
FROM node:24-bookworm-slim AS frontend
WORKDIR /build/client
COPY client/package*.json ./
RUN npm ci --no-audit --no-fund
COPY client/ ./
ENV VITE_BACKEND_URL=/api
RUN npm run build

FROM node:24-bookworm-slim AS backend
WORKDIR /build/server
COPY server/package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund

FROM python:3.13-slim-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends libstdc++6 libgomp1 \
    && rm -rf /var/lib/apt/lists/*
COPY --from=backend /usr/local/bin/node /usr/local/bin/node
ENV NODE_ENV=production \
    EMBEDDING_PROVIDER=local \
    DISABLE_SEARCH_HISTORY=true \
    FASTEMBED_CACHE_PATH=/opt/movix-model \
    HF_HOME=/opt/movix-model/huggingface \
    TOKENIZERS_PARALLELISM=false \
    PORT=10000
RUN pip install --no-cache-dir fastembed==0.10.0 \
    && python -c "from fastembed import TextEmbedding; TextEmbedding(model_name='BAAI/bge-small-en-v1.5', threads=2)"
WORKDIR /app
COPY --from=frontend /build/client/dist ./client/dist
COPY --from=backend /build/server/node_modules ./server/node_modules
COPY server/package.json ./server/
COPY server/src ./server/src
COPY data-pipeline/local_embedding_server.py ./data-pipeline/
COPY deploy/start.sh ./deploy/start.sh
RUN sed -i 's/\r$//' ./deploy/start.sh \
    && useradd --system --no-create-home --uid 10001 movix \
    && chown -R movix:movix /opt/movix-model
USER movix
EXPOSE 10000
CMD ["bash", "./deploy/start.sh"]
