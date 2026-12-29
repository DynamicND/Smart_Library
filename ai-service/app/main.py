from contextlib import asynccontextmanager
from typing import Literal

from fastapi import FastAPI

from app.discovery.routes import router, warm_model
from app.discovery.writing import warm_writer


@asynccontextmanager
async def lifespan(_: FastAPI):
    warm_model()
    warm_writer()
    yield


app = FastAPI(title="Thư viện sách thông minh — Dịch vụ AI nội bộ", version="0.2.0", lifespan=lifespan)
app.include_router(router)


@app.get("/internal/health")
def health() -> dict[str, Literal["ok"]]:
    return {"status": "ok"}

