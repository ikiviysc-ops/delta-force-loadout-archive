FROM mcr.microsoft.com/playwright:v1.58.2-noble

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends python3 && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY . .

ENV PORT=10000
ENV PLAYWRIGHT_USE_BUNDLED=1
ENV PLAYWRIGHT_NO_SANDBOX=1
ENV PYTHONUNBUFFERED=1

CMD ["python3", "server.py"]
