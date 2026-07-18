
import io
from fastapi import APIRouter, Request
from fastapi.responses import StreamingResponse
from backend.config import GenerationConfig, Txt2ImgRequest


router = APIRouter()

@router.post("/text-to-image")
async def text_to_image(body: Txt2ImgRequest, request: Request):
    manager = request.app.state.sdxl

    config = GenerationConfig(
        prompt=body.prompt,
        negative_prompt=body.negative_prompt,
        steps=body.steps,
        guidance_scale=body.guidance_scale,
    )

    image = manager.generate(config)

    # Return image bytes directly — UI handles display/download
    buf = io.BytesIO()
    image.save(buf, format="PNG")
    buf.seek(0)

    return StreamingResponse(buf, media_type="image/png")