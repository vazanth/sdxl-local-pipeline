from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from contextlib import asynccontextmanager
from fastapi.responses import FileResponse

from backend.sdxl_wrapper import SDXLManager
from backend.routers import inpaint, txt2img, img2img


@asynccontextmanager
async def lifespan(app: FastAPI):
    manager = SDXLManager()
    app.state.sdxl = manager
    yield
    del app.state.sdxl


app = FastAPI(title="SDXL Pipeline API", lifespan=lifespan)

app.include_router(txt2img.router, prefix="/generate")
app.include_router(img2img.router, prefix="/generate")
app.include_router(inpaint.router, prefix="/generate")

FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"
app.mount("/static", StaticFiles(directory=str(FRONTEND_DIR)), name="static")


@app.get("/")
def serve_frontend():
    return FileResponse(str(FRONTEND_DIR / "index.html"))
