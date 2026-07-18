import torch
from diffusers import AutoPipelineForText2Image, AutoPipelineForImage2Image
from typing import Optional
from .config import GenerationConfig


class SDXLManager:
    def __init__(self):
        self.pipe = None
        self.inpaint_pipe = None
        self.base_model_id = "stabilityai/stable-diffusion-xl-base-1.0"
        self.inpaint_model_id = "diffusers/stable-diffusion-xl-1.0-inpainting-0.1"

    def load_base_model(self):
        if self.pipe is None:
            print("Loading Base SDXL Model...")
            self.pipe = AutoPipelineForText2Image.from_pretrained(
                self.base_model_id,
                torch_dtype=torch.float16,
                variant="fp16",
                use_safetensors=True,
            )
            self.pipe.enable_model_cpu_offload()

    def load_inpaint_model(self):
        if self.inpaint_pipe is None:
            from diffusers import AutoPipelineForInpainting
            print("Loading Dedicated Inpainting SDXL Model...")
            self.inpaint_pipe = AutoPipelineForInpainting.from_pretrained(
                self.inpaint_model_id,
                torch_dtype=torch.float16,
                variant="fp16",
                use_safetensors=True,
            )
            self.inpaint_pipe.enable_model_cpu_offload()

    def generate(self, config: GenerationConfig):
        generator = None
        if config.seed is not None:
            generator = torch.Generator(device="cpu").manual_seed(config.seed)

        if config.image is not None:
            if config.mask is not None:
                # Inpainting — surgical edits using dedicated model
                self.load_inpaint_model()
                
                image = self.inpaint_pipe(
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
                # Image-to-Image: reuse loaded base model weights via from_pipe()
                self.load_base_model()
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
            self.load_base_model()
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
