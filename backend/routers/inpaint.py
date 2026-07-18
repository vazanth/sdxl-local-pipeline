from typing import Annotated
from PIL import Image
from fastapi import APIRouter, File, Request, Depends, UploadFile
import io

from starlette.responses import StreamingResponse
from backend.config import GenerationConfig, InpaintRequest, get_inpaint_request


router = APIRouter()


@router.post("/inpaint")
async def inpaint(
    request: Request,
    body: Annotated[InpaintRequest, Depends(get_inpaint_request)],
    image: UploadFile = File(...),
    mask_image: UploadFile = File(...),
):
    manager = request.app.state.sdxl

    image_contents = await image.read()
    input_image = (
        Image.open(io.BytesIO(image_contents)).convert("RGB").resize((1024, 1024))
    )
    mask_contents = await mask_image.read()
    input_mask = Image.open(io.BytesIO(mask_contents)).convert("L").resize((1024, 1024))

    # DEBUG: Save what we're actually sending to SDXL
    input_image.save("debug_input_image.png")
    input_mask.save("debug_input_mask.png")
    print(f"[DEBUG] Prompt: {body.prompt}")
    print(f"[DEBUG] Negative: {body.negative_prompt}")
    print(f"[DEBUG] Strength: {body.strength}, Steps: {body.steps}")
    print(f"[DEBUG] Image size: {input_image.size}, Mask size: {input_mask.size}")
    print(f"[DEBUG] Mask mode: {input_mask.mode}")
    # Check mask pixel values
    import numpy as np
    mask_arr = np.array(input_mask)
    print(f"[DEBUG] Mask min={mask_arr.min()}, max={mask_arr.max()}, mean={mask_arr.mean():.1f}")
    print(f"[DEBUG] White pixels (>128): {(mask_arr > 128).sum()}, Black pixels (<=128): {(mask_arr <= 128).sum()}")

    config = GenerationConfig(
        prompt=body.prompt,
        negative_prompt=body.negative_prompt,
        image=input_image,
        mask=input_mask,
        strength=body.strength,
        steps=body.steps,
        guidance_scale=15.0,
    )
    result = manager.generate(config)
    buf = io.BytesIO()
    result.save(buf, format="PNG")
    buf.seek(0)
    return StreamingResponse(buf, media_type="image/png")
