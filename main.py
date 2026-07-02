import re
from PIL import Image
from src import GenerationConfig
from src import SDXLManager


def sanitize_filename(text: str) -> str:
    """Remove characters that are illegal in Windows filenames and truncate."""
    clean = re.sub(r'[<>:"/\\|?*]', '', text)
    return clean[:80]  # Truncate to avoid overly long filenames


def main():
    sdxl_manager = SDXLManager()
    sdxl_manager.load_model()

    print("Choose a mode:")
    print("1. Text to Image")
    print("2. Image to Image")
    choice = input("Enter your choice (1 or 2): ")

    if choice == "1":
        user_prompt = input("Enter your prompt: ")

        config = GenerationConfig(prompt=user_prompt)

        print("Generating image...")

        image = sdxl_manager.generate(config)

        filename = sanitize_filename(user_prompt)
        image.save(f"output/{filename}.png")

        print(f"Image saved to output/{filename}.png")

    elif choice == "2":
        image_path = input("Enter the path to your image: ").strip('"')
        user_prompt = input("Enter your transformation prompt: ")

        # Load the image from disk into a PIL Image object
        input_image = Image.open(image_path).convert("RGB")

        # Resize to 1024x1024 — SDXL needs dimensions that are multiples of 8
        input_image = input_image.resize((1024, 1024))

        config = GenerationConfig(prompt=user_prompt, image=input_image)

        print("Generating image...")

        image = sdxl_manager.generate(config)

        filename = sanitize_filename(user_prompt)
        image.save(f"output/{filename}.png")

        print(f"Image saved to output/{filename}.png")

    else:
        print("Invalid choice. Please enter 1 or 2.")


if __name__ == "__main__":
    main()
