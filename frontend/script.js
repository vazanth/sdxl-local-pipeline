// Tab Switching Logic
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document
      .querySelectorAll(".tab-btn")
      .forEach((b) => b.classList.remove("active"));
    document
      .querySelectorAll(".tab-content")
      .forEach((c) => c.classList.remove("active"));

    btn.classList.add("active");
    document.getElementById(btn.dataset.tab).classList.add("active");
  });
});

let selectedFile = null;
// Dropzone Logic
// 1. Find all dropzones on the page (supports multiple tabs)
document.querySelectorAll(".dropzone").forEach((dropzone) => {
  // 2. Scope your existing variables to THIS specific dropzone instance
  const fileInput = dropzone.querySelector(".img-upload");
  const imgPreview = dropzone.querySelector(".img-preview");
  const dropzoneText = dropzone.querySelector(".dropzone-text");

  // 3. Your click logic (stops event bubbling if clicking the preview image)
  dropzone.addEventListener("click", (e) => {
    if (e.target !== imgPreview) {
      fileInput.click();
    }
  });

  // 4. Your exact change logic, now completely isolated per tab
  fileInput.addEventListener("change", (e) => {
    if (e.target.files.length > 0) {
      selectedFile = e.target.files[0];
      const url = URL.createObjectURL(selectedFile);
      imgPreview.src = url;
      imgPreview.style.display = "block";
      dropzoneText.style.display = "none";

      // Your LiteRT canvas drawing function can be called here:
      // drawImageToCanvas(selectedFile);
    }
  });
});

let currentBlob = null;

async function generateTxt2Img() {
  const prompt = document.getElementById("txt-prompt").value;
  const steps = document.getElementById("txt-steps").value;
  const guidance = document.getElementById("txt-guidance").value;

  if (!prompt) return alert("Please enter a prompt!");

  showLoader();

  try {
    const response = await fetch("/generate/text-to-image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt: prompt,
        steps: parseInt(steps),
        guidance_scale: parseFloat(guidance),
      }),
    });

    if (!response.ok) throw new Error("Generation failed");

    currentBlob = await response.blob();
    showResult(currentBlob);
  } catch (e) {
    alert(e.message);
    hideLoader();
  }
}

async function generateImg2Img() {
  const prompt = document.getElementById("img-prompt").value;
  const strength = document.getElementById("img-strength").value;
  const steps = document.getElementById("img-steps").value;

  if (!prompt) return alert("Please enter a prompt!");
  if (!selectedFile) return alert("Please upload an image!");

  showLoader();

  const formData = new FormData();
  formData.append("prompt", prompt);
  formData.append("image", selectedFile);
  formData.append("strength", strength);
  formData.append("steps", steps);

  try {
    const response = await fetch("/generate/image-to-image", {
      method: "POST",
      body: formData,
    });

    if (!response.ok) throw new Error("Generation failed");

    currentBlob = await response.blob();
    showResult(currentBlob);
  } catch (e) {
    alert(e.message);
    hideLoader();
  }
}

async function processImg() {
  if (!window.liteRtModel || typeof window.liteRtModel.run !== "function") {
    console.warn(
      "LiteRT model is not fully loaded or compiled yet. Please wait.",
    );
    alert("LiteRT model is not fully loaded");
    return;
  }
  if (!selectedFile) {
    return alert("Please upload an image!");
  }
  await drawImageToCanvas();
  const yourFloat32Array = preprocessCanvasToFloat32();

  const inputTensor = new window.Tensor(yourFloat32Array, [1, 256, 256, 3]);
  const output = await window.liteRtModel.run([inputTensor]);
  const outputTensor = output[0];
  console.log("output", outputTensor);
  const cpuTensor = await outputTensor.moveTo("wasm");

  // 3. Extract the underlying raw Float32Array numbers
  const outputFloatArray = cpuTensor.toTypedArray();
  renderFloat32ToCanvas(outputFloatArray, 256, 256);
  inputTensor.delete();
  cpuTensor.delete();
  output.delete(); // Drops the outer results container array

  console.log("Successfully rendered model prediction to canvas!");
}

function drawImageToCanvas() {
  return new Promise((resolve) => {
    const canvas = document.getElementById("litert-canvas");
    const ctx = canvas.getContext("2d");
    const img = new Image();
    img.onload = function () {
      // 4. Force the image to exactly 256x256!
      // (The AI model strictly expects 256x256, but you were setting it to original img.width)
      canvas.width = 256;
      canvas.height = 256;
      ctx.drawImage(img, 0, 0, 256, 256);
      console.log("Image successfully drawn to canvas!");
      resolve(); // Tell JavaScript we are done!
    };
    img.src = URL.createObjectURL(selectedFile);
  });
}

function preprocessCanvasToFloat32() {
  const canvas = document.getElementById("litert-canvas");
  const ctx = canvas.getContext("2d");

  // 1. Grab the raw RGBA pixel data from the canvas
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imgData.data; // This is a Uint8ClampedArray [R,G,B,A, R,G,B,A, ...]

  const totalPixels = canvas.width * canvas.height;

  // 2. Allocate a Float32Array exactly sized for RGB (3 channels per pixel)
  const float32Array = new Float32Array(totalPixels * 3);

  let targetIndex = 0;

  // 3. Loop through the source array, skipping the Alpha channel
  for (let i = 0; i < data.length; i += 4) {
    // Normalize each value by dividing by 255.0
    float32Array[targetIndex++] = data[i] / 255.0; // Red
    float32Array[targetIndex++] = data[i + 1] / 255.0; // Green
    float32Array[targetIndex++] = data[i + 2] / 255.0; // Blue
    // data[i + 3] is Alpha, which we completely ignore
  }

  return float32Array;
}

function renderFloat32ToCanvas(maskArray, width, height) {
  const canvas = document.getElementById("litert-canvas"); // Reuse the original canvas
  const ctx = canvas.getContext("2d");

  // 1. Get the original image pixels we drew earlier!
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  // 2. Get the color from your color picker (e.g., "#ff0000")
  const hexColor = document.getElementById("color-picker").value;
  const tintR = parseInt(hexColor.substr(1, 2), 16);
  const tintG = parseInt(hexColor.substr(3, 2), 16);
  const tintB = parseInt(hexColor.substr(5, 2), 16);

  // We MUST read this inside the function, otherwise it only reads it once when the page loads!
  const targetClass = parseInt(document.getElementById("target-dropdown").value);

  let maskIndex = 0;

  // 3. Loop through every pixel
  //   // We only want to recolor the person!
  //   // Mix the original color with the tint color based on the mask probability.
  //   if (maskValue > 0.3) {
  //     // 0.5 is a 50% opacity blend so it looks somewhat natural over clothing/skin
  //     const blendStrength = maskValue * 0.5;

  //     data[i] = data[i] * (1 - blendStrength) + tintR * blendStrength; // Red
  //     data[i + 1] = data[i + 1] * (1 - blendStrength) + tintG * blendStrength; // Green
  //     data[i + 2] = data[i + 2] * (1 - blendStrength) + tintB * blendStrength; // Blue
  //   }
  // }

  // Example of how the code changes for a Multi-Class Model
  for (let i = 0; i < data.length; i += 4) {
    // We get the specific probability for the user's chosen dropdown class!
    // (e.g. if targetClass is 4, we check maskArray[maskIndex + 4])
    const probability = maskArray[maskIndex + targetClass];
    if (probability > 0.3) {
      const blendStrength = probability * 0.5;
      data[i] = data[i] * (1 - blendStrength) + tintR * blendStrength;
      data[i + 1] = data[i + 1] * (1 - blendStrength) + tintG * blendStrength;
      data[i + 2] = data[i + 2] * (1 - blendStrength) + tintB * blendStrength;
    }

    // Move to the next block of 6 probabilities for the next pixel
    maskIndex += 6;
  }

  // 4. Overwrite the canvas with our newly color-tinted image!
  ctx.putImageData(imgData, 0, 0);
}

function showLoader() {
  document.getElementById("result-container").style.display = "none";
  document.getElementById("loader").style.display = "block";
}

function hideLoader() {
  document.getElementById("loader").style.display = "none";
}

function showResult(blob) {
  hideLoader();
  const url = URL.createObjectURL(blob);
  document.getElementById("result-image").src = url;
  document.getElementById("result-container").style.display = "block";
}

function downloadImage() {
  if (!currentBlob) return;
  const url = URL.createObjectURL(currentBlob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `sdxl-generation-${Date.now()}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
