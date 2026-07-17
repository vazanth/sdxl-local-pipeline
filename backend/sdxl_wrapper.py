import torch
from diffusers import AutoPipelineForText2Image, AutoPipelineForImage2Image
from typing import Optional
from .config import GenerationConfig


class SDXLManager:
    def __init__(
        self, model_id: Optional[str] = "stabilityai/stable-diffusion-xl-base-1.0"
    ):
        self.pipe = None
        self.model_id = model_id

    def load_model(self):
        self.pipe = AutoPipelineForText2Image.from_pretrained(
            self.model_id,
            torch_dtype=torch.float16,
            variant="fp16",
            use_safetensors=True,
        )
        self.pipe.enable_model_cpu_offload()

    def generate(self, config: GenerationConfig):
        if self.pipe is None:
            self.load_model()
        generator = None
        if config.seed is not None:
            generator = torch.Generator(device="cpu").manual_seed(config.seed)

        if config.image is not None:
            if config.mask is not None:
                # Inpainting — surgical edits
                from diffusers import AutoPipelineForInpainting

                inpaint_pipe = AutoPipelineForInpainting.from_pipe(self.pipe)
                inpaint_pipe.enable_model_cpu_offload()
                image = inpaint_pipe(
                    prompt=config.prompt,
                    negative_prompt=config.negative_prompt,
                    image=config.image,
                    mask_image=config.mask,
                    strength=config.strength,
                    num_inference_steps=config.steps,
                    guidance_scale=config.guidance_scale,
                    generator=generator,
                ).images[0]
            else:
                # Image-to-Image: reuse loaded model weights via from_pipe()
                img2img_pipe = AutoPipelineForImage2Image.from_pipe(self.pipe)
                img2img_pipe.enable_model_cpu_offload()

                image = img2img_pipe(
                    prompt=config.prompt,
                    negative_prompt=config.negative_prompt,
                    image=config.image,
                    strength=config.strength,
                    num_inference_steps=config.steps,
                    guidance_scale=config.guidance_scale,
                    generator=generator,
                ).images[0]
        else:
            # Text-to-Image: use the base pipeline directly
            image = self.pipe(
                prompt=config.prompt,
                negative_prompt=config.negative_prompt,
                num_inference_steps=config.steps,
                guidance_scale=config.guidance_scale,
                width=config.width,
                height=config.height,
                generator=generator,
            ).images[0]

        return image
