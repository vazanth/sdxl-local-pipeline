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
  
  const checkedBoxes = document.querySelectorAll("#target-checkboxes input[type='checkbox']:checked");
  const targetClasses = Array.from(checkedBoxes).map(cb => parseInt(cb.value));
  if (targetClasses.length === 0) {
    alert("Please select at least one target class to replace!");
    inputTensor.delete();
    cpuTensor.delete();
    outputTensor.delete();
    hideLoader();
    return;
  }

  const maskBlob = await generateMaskBlob(
    outputFloatArray,
    256,
    256,
    targetClasses,
  );
  inputTensor.delete();
  cpuTensor.delete();
  outputTensor.delete();

  const promptText = document.getElementById("inpaint-prompt").value;
  if (!promptText) {
    return alert("Please enter a prompt!");
  }
  showLoader();

  await generateInpaint(promptText, selectedFile, maskBlob);
}

async function generateInpaint(promptText, selectedFile, maskBlob) {
  const formData = new FormData();
  formData.append("prompt", promptText);
  formData.append("image", selectedFile);

  const strength = document.getElementById("inpaint-strength").value;
  const steps = document.getElementById("inpaint-steps").value;
  
  const negativePromptInput = document.getElementById("inpaint-negative-prompt");
  if (negativePromptInput && negativePromptInput.value) {
    formData.append("negative_prompt", negativePromptInput.value);
  }

  formData.append("mask_image", maskBlob, "mask.png");
  formData.append("strength", strength);
  formData.append("steps", steps);
  try {
    // 3. Hit your brand new FastAPI endpoint!
    const response = await fetch("/generate/inpaint", {
      method: "POST",
      body: formData,
    });
    if (!response.ok) {
      throw new Error(`API Error: ${response.statusText}`);
    }
    // 4. Retrieve the photorealistic SDXL image and put it on the screen!
    const resultBlob = await response.blob();
    const resultUrl = URL.createObjectURL(resultBlob);

    document.getElementById("result-image").src = resultUrl;
    document.getElementById("result-container").style.display = "block";
    hideLoader();
  } catch (error) {
    console.error("Error during inpainting:", error);
    alert(error.message);
    hideLoader();
  }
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

function generateMaskBlob(maskArray, width, height, targetClasses) {
  return new Promise((resolve) => {
    // 1. Create a brand new, invisible canvas in memory
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");

    // 2. Create a blank canvas pixel array
    const imgData = ctx.createImageData(width, height);
    const data = imgData.data;

    let maskIndex = 0;

    // 3. Loop through every pixel
    for (let i = 0; i < data.length; i += 4) {
      // Find the maximum probability among all selected classes
      let maxProbability = 0;
      for (const targetClass of targetClasses) {
        const probability = maskArray[maskIndex + targetClass];
        if (probability > maxProbability) {
          maxProbability = probability;
        }
      }

      // If LiteRT is confident this pixel is one of the target classes, paint it WHITE.
      // Otherwise, paint it BLACK.
      if (maxProbability > 0.3) {
        data[i] = 255; // Red
        data[i + 1] = 255; // Green
        data[i + 2] = 255; // Blue
        data[i + 3] = 255; // Alpha (fully opaque)
      } else {
        data[i] = 0;
        data[i + 1] = 0;
        data[i + 2] = 0;
        data[i + 3] = 255;
      }

      // The multi-class model outputs 6 probabilities per pixel,
      // so we jump 6 spots ahead to get to the next pixel!
      maskIndex += 6;
    }

    // 4. Put our generated black & white pixels onto the invisible canvas
    ctx.putImageData(imgData, 0, 0);

    // DEBUG: Also put it on the VISIBLE canvas so you can see what is happening!
    const debugCanvas = document.getElementById("litert-canvas");
    const debugCtx = debugCanvas.getContext("2d");
    debugCtx.putImageData(imgData, 0, 0);

    // 5. Convert the canvas into a file (Blob) we can send to your FastAPI backend
    canvas.toBlob((blob) => {
      resolve(blob);
    }, "image/png");
  });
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
