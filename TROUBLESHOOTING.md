# SDXL Studio Troubleshooting & Developer Log 🛠️

This document outlines the major errors, hidden causes, and engineering fixes encountered during the development of the SDXL Local Pipeline & Studio. Use this guide to resolve system, runtime, or pipeline issues.

## Common Error & Troubleshooting Log

| Error Message / Symptom | Real Cause | Engineering Fix |
| :--- | :--- | :--- |
| `CUDA kernel errors might be asynchronously reported` | Input image dimensions are not divisible by 8, breaking the latent space diffusion process. | Ensure all inputs are resized to `1024×1024` (or dimensions divisible by 8) prior to passing to the wrapper pipeline. |
| Pipeline hangs or freezes at 0% during generation | Uploaded image contains an Alpha (RGBA) channel, which the VAE model cannot process. | Convert the source image using `.convert("RGB")` before resizing and sending it to the pipeline. |
| `RuntimeError: enable_model_cpu_offload requires accelerator` | PyTorch was installed without CUDA acceleration support (CPU-only), or the `accelerate` library is missing. | Reinstall PyTorch pointing directly to the CUDA wheel: `pip install torch --index-url https://download.pytorch.org/whl/cu121` and ensure `accelerate` is installed. |
| Suit/Hair color refuses to change despite explicit prompts (e.g. still blue) | The standard Text2Image base model (`stable-diffusion-xl-base-1.0`) lacks 9-channel UNet conditioning and clings to original colors. | Switch to the dedicated `stable-diffusion-xl-1.0-inpainting-0.1` model, raise `guidance_scale` to `15.0`, and add explicit color bans to the negative prompt. |
| Mask highlights the wrong region (e.g. skin instead of dress) | The tall or wide aspect ratio of the image gets squashed to a `256x256` square, distorting human proportions for LiteRT. | Crop the source image to a `1:1` square aspect ratio before uploading it, maintaining normal proportions for LiteRT's anatomy model. |
| `HTTP 422 Unprocessable Entity` on Form submission | FastAPI's Pydantic model validation fails when receiving mixed `multipart/form-data` (files and metadata fields). | Implement a custom dependency handler `Depends(get_inpaint_request)` in `config.py` using `Annotated[str, Form()]` to manually parse incoming form data. |
| Browser tab spins / loads indefinitely | Headless Uvicorn process didn't terminate cleanly, leaving a zombie background worker listening on port `8000`. | Run `Get-Process -Name python \| Stop-Process -Force` in PowerShell (or kill python processes via Task Manager) to clear port 8000. |
| LiteRT Recolored output is tiny and blurry | Coloring operations were performed directly on the downscaled `256x256` model canvas. | Extract the `256x256` mask, stretch it to match the original image size using browser-based bilinear scaling, and perform color blending on high-res pixels. |
| AI generates a Bat-symbol instead of a Superman symbol | The model associated words like "tactical bodysuit" with Batman, causing concept bleeding. | Clean prompt language to avoid keywords associated with other characters, and rely on `guidance_scale` to assert prompt boundaries. |
