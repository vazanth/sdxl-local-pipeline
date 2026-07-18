from dataclasses import dataclass
from typing import Annotated, Optional
from PIL.Image import Image

from fastapi import Form
from pydantic import BaseModel


@dataclass
class GenerationConfig:
    prompt: str
    image: Optional[Image] = None
    mask: Optional[Image] = None
    strength: float = 0.65
    negative_prompt: str = "blurry, low quality"
    steps: int = 40
    guidance_scale: float = 7.5
    width: int = 1024
    height: int = 1024
    seed: Optional[int] = None


class Txt2ImgRequest(BaseModel):
    prompt: str
    negative_prompt: str = "ugly, deformed, noisy, blurry, low contrast, bad anatomy, bad proportions, distorted face, double eyes, extra limbs, extra fingers, cartoon, drawing, painting"
    steps: int = 40
    guidance_scale: float = 7.5


class InpaintRequest(BaseModel):
    prompt: str
    negative_prompt: str = "ugly, blurry, poor quality, distorted, cartoon, drawing"
    strength: float = 0.8
    steps: int = 40


def get_inpaint_request(
    prompt: Annotated[str, Form(...)],
    negative_prompt: Annotated[str, Form()] = "ugly, blurry, poor quality, distorted, cartoon, drawing",
    strength: Annotated[float, Form()] = 0.8,
    steps: Annotated[int, Form()] = 40,
) -> InpaintRequest:
    return InpaintRequest(
        prompt=prompt,
        negative_prompt=negative_prompt,
        strength=strength,
        steps=steps,
    )
