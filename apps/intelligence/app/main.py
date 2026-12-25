from fastapi import FastAPI
from app.routers import copilot, health, leads

app = FastAPI(
    title="ClientSphere Intelligence Service",
    version="1.0.0",
    description="Lead processing, sales intelligence, and grounded retrieval service",
)

app.include_router(health.router)
app.include_router(leads.router)
app.include_router(copilot.router)
