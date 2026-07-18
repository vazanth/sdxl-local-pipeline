# SDXL Studio & Local Pipeline 🎨

A robust, GPU-accelerated local web application and pipeline for generating and editing images using **Stable Diffusion XL (SDXL)**. This project leverages the Hugging Face `diffusers` library and a fast FastAPI backend, combined with a premium web frontend and client-side machine learning for precise semantic editing.

## Features
- **Text-to-Image:** Generate high-resolution (1024x1024) images from text prompts with customizable negative prompts to prevent anatomical distortions and artifacts.
- **Image-to-Image:** Transform existing images while preserving structure and pose.
- **Fast Recolor (LiteRT Only):** Instantly change colors of specific image targets (e.g. hair, clothing) locally in the browser using the CPU. Employs a hardware-accelerated bilinear upscaling mask pipeline to preserve highlights and texture details at the original image's native resolution.
- **Smart Inpainting (SDXL):** Precise generative localized editing powered by the dedicated `stable-diffusion-xl-1.0-inpainting-0.1` model. Lazy-loaded on-demand to manage system memory.
- **Dynamic Mask Composition:** Select and combine multiple target classes (Background, Hair, Body Skin, Face Skin, Clothes, Accessories) using checkboxes to define the edit area.
- **Advanced Controls:** Fine-tune generations in the web UI using sliders/inputs for Strength, Steps, Prompts, and Negative Prompts across tabs.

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

## Inpainting & Recolor Guide

### Option 1: Fast Recolor (LiteRT Only)
1. Navigate to the **Fast Recolor (LiteRT Only)** tab.
2. Upload your source image.
3. Choose a target color using the color picker.
4. Check the targets you want to recolor (e.g. checking **Clothes** and **Accessories**).
5. Click **Instantly Recolor (LiteRT Only)** to see the output immediately rendered at full native resolution!

### Option 2: Smart Inpainting (SDXL)
1. Navigate to the **Smart Inpainting (SDXL)** tab.
2. Upload your source image.
3. Select the target classes using the checkboxes to build the mask.
4. Enter a detailed prompt describing what should fill the masked area (e.g., *"A beautiful white wedding gown"* or *"Sleek black superhero suit"*).
5. Add a **Negative Prompt** (e.g., *"blue, red"*) to restrict colors.
6. Set **Strength** (use `1.0` for full replacement of the original pixels, or `0.85` to retain muscle/pose outlines).
7. Click **Process Image**!
