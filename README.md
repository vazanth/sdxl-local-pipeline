# SDXL Studio & Local Pipeline 🎨

A robust, GPU-accelerated local web application and pipeline for generating and editing images using **Stable Diffusion XL (SDXL)**. This project leverages the Hugging Face `diffusers` library and a fast FastAPI backend, combined with a premium web frontend and client-side machine learning for precise semantic editing.

## Features
- **Text-to-Image:** Generate high-resolution (1024x1024) images from text prompts.
- **Image-to-Image:** Transform existing images while preserving structure and pose.
- **Local Semantic Inpainting (Fast Recolor):** Precise localized editing (e.g. changing clothing, swapping hair, replacing backgrounds) using a client-side TFLite model (**LiteRT**) running directly in the browser.
- **Dynamic Mask Composition:** Select and combine multiple target classes (Background, Hair, Body Skin, Face Skin, Clothes, Accessories) using checkboxes to define the edit area.
- **Dual-Model Lazy Loading:** Uses Hugging Face's `from_pipe()` method to share base model weights between Text2Img and Img2Img, and lazy-loads the dedicated `stable-diffusion-xl-1.0-inpainting-0.1` model only when performing inpainting to manage VRAM.
- **Advanced Controls:** Fine-tune generations in the web UI using sliders/inputs for Strength, Steps, Prompts, and Negative Prompts.

## Tech Stack
- **Backend:** FastAPI, PyTorch, Diffusers, Uvicorn, Python-Multipart
- **Frontend:** Vanilla HTML5, CSS3, Javascript, TensorFlow Lite / LiteRT (Client-Side Segmentation)

## Prerequisites
- **Python 3.10.x** (or later, tested with 3.10 and 3.13)
- **NVIDIA GPU** with at least 8GB VRAM (e.g., RTX 3070 Ti or better)
- **CUDA 12.1+** toolkit

## Installation & Running

1. **Clone the repository:**
   ```bash
   git clone https://github.com/vazanth/sdxl-local-pipeline.git
   cd sdxl-local-pipeline
   ```

2. **Run the Development Server:**
   You can start the backend and automatically load the frontend using `uv` (recommended) or traditional pip/python:
   
   Using the `dev.bat` script:
   ```bash
   dev.bat
   ```
   Or manually:
   ```bash
   python backend/main.py
   ```

3. **Open the Web Interface:**
   Once Uvicorn starts, open your browser and navigate to:
   ```text
   http://localhost:8000
   ```

## Inpainting Guide
To perform precise semantic editing (e.g., changing clothing):
1. Navigate to the **Fast Recolor (Local)** tab.
2. Upload your source image.
3. Select the target classes using the checkboxes (e.g., check **Clothes** and **Accessories** to capture hats/capes).
4. Wait a moment for the local LiteRT model to isolate the chosen regions (visible on the preview canvas).
5. Enter a prompt describing what should fill the masked area (e.g., *"A beautiful white wedding gown"* or *"Sleek black superhero suit"*).
6. Optionally set a **Negative Prompt** (e.g., *"blue, red"*) to banish unwanted colors.
7. Set **Strength** (use `1.0` for full replacement of the original pixels, or `0.8` to preserve some texture/muscle outlines).
8. Click **Process Image**!
