FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DB_PATH=/data/store.db

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app.py .
COPY templates ./templates
COPY static ./static

RUN mkdir -p /data
EXPOSE 3000

CMD ["flask", "--app", "app", "run", "--host=0.0.0.0", "--port=3000", "--no-debugger", "--no-reload"]
