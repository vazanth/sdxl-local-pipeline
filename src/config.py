from dataclasses import dataclass
from typing import Optional
from PIL.Image import Image


@dataclass
class GenerationConfig:
    prompt: str
    image: Optional[Image] = None
    strength: float = 0.65
    negative_prompt: str = "blurry, low quality"
    steps: int = 40
    guidance_scale: float = 7.5
    width: int = 1024
    height: int = 1024
    seed: Optional[int] = None
