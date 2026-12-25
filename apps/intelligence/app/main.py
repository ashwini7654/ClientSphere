import json
import logging
import time
from fastapi import FastAPI, Request
from app.routers import analytics, copilot, health, leads

logging.basicConfig(level=logging.INFO, format="%(message)s")
logger = logging.getLogger("clientsphere-intelligence")

app = FastAPI(
    title="ClientSphere Intelligence Service",
    version="1.0.0",
    description="Lead processing, sales intelligence, and grounded retrieval service",
)


@app.middleware("http")
async def structured_request_logger(request: Request, call_next):
    started = time.perf_counter()
    response = await call_next(request)
    latency_ms = int((time.perf_counter() - started) * 1000)
    logger.info(
        json.dumps(
            {
                "service": "clientsphere-intelligence",
                "method": request.method,
                "path": request.url.path,
                "status_code": response.status_code,
                "latency_ms": latency_ms,
            }
        )
    )
    return response


app.include_router(health.router)
app.include_router(leads.router)
app.include_router(analytics.router)
app.include_router(copilot.router)
