FROM python:3.12-slim AS builder
RUN apt-get update && apt-get install -y --no-install-recommends build-essential cmake
RUN CMAKE_BUILD_PARALLEL_LEVEL=4 CMAKE_ARGS="-DGGML_NATIVE=OFF -DGGML_OPENMP=OFF" python -m pip wheel --no-deps --wheel-dir /wheels llama-cpp-python==0.3.18

FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /app
COPY requirements.txt .
RUN python -m pip install --no-cache-dir -r requirements.txt
COPY --from=builder /wheels/ /wheels/
RUN python -m pip install --no-cache-dir /wheels/*.whl && python -c "import llama_cpp"
COPY app/ app/

EXPOSE 8001
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8001"]
