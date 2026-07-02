# SDXL Local Pipeline 🎨

A robust, local Python CLI application for generating images using **Stable Diffusion XL (SDXL)**. This project leverages the Hugging Face `diffusers` library to provide both **Text-to-Image** and **Image-to-Image** generation capabilities directly from your terminal.

## Features
- **Text-to-Image:** Generate high-resolution (1024x1024) images from text prompts.
- **Image-to-Image:** Transform existing images (change clothing, art styles, environments) while preserving their underlying structure.
- **VRAM Optimized:** Uses Hugging Face's `from_pipe()` method to share model weights between pipelines, and `enable_model_cpu_offload()` to dynamically manage GPU memory. Runs comfortably on GPUs with 8GB VRAM.
- **Smart Pathing:** Automatically sanitizes output filenames and strips illegal characters from Windows paths.

## Prerequisites
- **Python 3.10.x** (Python 3.13 is not fully supported by stable PyTorch GPU releases yet)
- **NVIDIA GPU** with at least 8GB VRAM (e.g., RTX 3070 Ti or better)
- **CUDA 12.1** toolkit

## Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/vazanth/sdxl-local-pipeline.git
   cd sdxl-local-pipeline
   ```

2. **Create and activate a virtual environment (Python 3.10):**
   ```bash
   python -m venv .venv
   # Windows:
   .venv\Scripts\activate
   # Mac/Linux:
   source .venv/bin/activate
   ```

3. **Install PyTorch (CUDA 12.1):**
   ```bash
   pip install --no-cache-dir torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu121
   ```

4. **Install the remaining dependencies:**
   ```bash
   pip install diffusers accelerate transformers safetensors Pillow
   ```

## Usage

Simply run the main script from your terminal:

```bash
python main.py
```

You will be presented with a menu:
```text
Choose a mode:
1. Text to Image
2. Image to Image
Enter your choice (1 or 2):
```

### Option 1: Text to Image
Enter a detailed prompt describing what you want.
> **Example Prompt:** "A cinematic shot of a man walking down a dark cyberpunk alley at night, neon signs, rain reflections on the ground, 8k"

### Option 2: Image to Image
Provide the absolute path to an existing image on your computer, followed by a transformation prompt. The image will automatically be resized to 1024x1024 for SDXL compatibility.
> **Example Prompt:** "A stunning oil painting of a dog sitting on a velvet couch, Renaissance art style"

Images are automatically saved in the `output/` directory, named after your prompt!

## Configuration (`src/config.py`)
You can tweak the generation settings in `src/config.py`:
- `steps`: (Default: 40) Inference steps. Higher means better quality but slower generation.
- `guidance_scale`: (Default: 7.5) How closely the model follows your prompt.
- `strength`: (Default: 0.65) For Image-to-Image only. Controls how much of the original image is replaced with noise before redrawing. A value of `0.65` is ideal for changing clothing or styles while keeping the original pose.
