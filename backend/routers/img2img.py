import io
from fastapi import APIRouter, Request, UploadFile, File, Form
from fastapi.responses import StreamingResponse
from PIL import Image
from backend.config import GenerationConfig

router = APIRouter()

@router.post("/image-to-image")
async def image_to_image(
    request: Request,
    prompt: str = Form(...),
    image: UploadFile = File(...),
    strength: float = Form(0.65),
    steps: int = Form(40),
):
    manager = request.app.state.sdxl

    # Read uploaded file → PIL Image (same flow as your CLI)
    contents = await image.read()
    input_image = Image.open(io.BytesIO(contents)).convert("RGB")
    input_image = input_image.resize((1024, 1024))

    config = GenerationConfig(
        prompt=prompt,
        image=input_image,
        strength=strength,
        steps=steps,
    )

    result = manager.generate(config)

    buf = io.BytesIO()
    result.save(buf, format="PNG")
    buf.seek(0)

    return StreamingResponse(buf, media_type="image/png")