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
  const negativePrompt = document.getElementById("txt-negative-prompt").value;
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
        negative_prompt: negativePrompt,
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

async function runRecolorLocal() {
  if (!window.liteRtModel || typeof window.liteRtModel.run !== "function") {
    alert("LiteRT model is not fully loaded yet.");
    return;
  }
  if (!selectedFile) {
    alert("Please upload an image first!");
    return;
  }
  
  // 1. Get original image dimensions
  const img = new Image();
  await new Promise((resolve) => {
    img.onload = resolve;
    img.src = URL.createObjectURL(selectedFile);
  });
  
  const origW = img.width;
  const origH = img.height;
  
  // 2. Create 256x256 canvas for LiteRT model
  const modelCanvas = document.createElement("canvas");
  modelCanvas.width = 256;
  modelCanvas.height = 256;
  const modelCtx = modelCanvas.getContext("2d");
  modelCtx.drawImage(img, 0, 0, 256, 256);
  
  // 3. Preprocess and run LiteRT model
  const float32Array = preprocessCanvasToFloat32Custom(modelCanvas);
  const inputTensor = new window.Tensor(float32Array, [1, 256, 256, 3]);
  const output = await window.liteRtModel.run([inputTensor]);
  const outputTensor = output[0];
  const cpuTensor = await outputTensor.moveTo("wasm");
  const maskArray = cpuTensor.toTypedArray();
  
  // 4. Get color and checkbox targets
  const colorHex = document.getElementById("recolor-color").value;
  const rgb = hexToRgb(colorHex);
  
  const checkedBoxes = document.querySelectorAll("#recolor-checkboxes input[type='checkbox']:checked");
  const targetClasses = Array.from(checkedBoxes).map(cb => parseInt(cb.value));
  
  if (targetClasses.length === 0) {
    alert("Please select at least one target class to color!");
    inputTensor.delete();
    cpuTensor.delete();
    outputTensor.delete();
    return;
  }
  
  // 5. Generate a 256x256 grayscale mask canvas
  const maskCanvas256 = document.createElement("canvas");
  maskCanvas256.width = 256;
  maskCanvas256.height = 256;
  const maskCtx256 = maskCanvas256.getContext("2d");
  const maskImgData256 = maskCtx256.createImageData(256, 256);
  const maskData256 = maskImgData256.data;
  let maskIndex = 0;
  
  for (let i = 0; i < maskData256.length; i += 4) {
    let maxProbability = 0;
    for (const targetClass of targetClasses) {
      const probability = maskArray[maskIndex + targetClass];
      if (probability > maxProbability) {
        maxProbability = probability;
      }
    }
    
    // Write LiteRT confidence values directly into grayscale pixels (0-255)
    const confidenceVal = maxProbability > 0.3 ? Math.round(maxProbability * 255) : 0;
    maskData256[i] = confidenceVal;     // R
    maskData256[i + 1] = confidenceVal; // G
    maskData256[i + 2] = confidenceVal; // B
    maskData256[i + 3] = 255;           // A (opaque)
    
    maskIndex += 6;
  }
  maskCtx256.putImageData(maskImgData256, 0, 0);
  
  // 6. Create high-res target canvases matching original dimensions
  const highResCanvas = document.createElement("canvas");
  highResCanvas.width = origW;
  highResCanvas.height = origH;
  const highResCtx = highResCanvas.getContext("2d");
  highResCtx.drawImage(img, 0, 0, origW, origH);
  
  const highResMaskCanvas = document.createElement("canvas");
  highResMaskCanvas.width = origW;
  highResMaskCanvas.height = origH;
  const highResMaskCtx = highResMaskCanvas.getContext("2d");
  
  // Stretch the 256x256 mask to high-res size using bilinear filtering (built-in browser smoothing)
  highResMaskCtx.imageSmoothingEnabled = true;
  highResMaskCtx.imageSmoothingQuality = "high";
  highResMaskCtx.drawImage(maskCanvas256, 0, 0, origW, origH);
  
  // 7. Perform the color blend on the high-res pixels
  const imgData = highResCtx.getImageData(0, 0, origW, origH);
  const data = imgData.data;
  
  const maskImgData = highResMaskCtx.getImageData(0, 0, origW, origH);
  const maskData = maskImgData.data;
  
  for (let i = 0; i < data.length; i += 4) {
    const maskVal = maskData[i] / 255.0; // Retrieve upscaled mask confidence (0.0 to 1.0)
    
    if (maskVal > 0) {
      const blendOpacity = 0.55 * maskVal;
      data[i] = Math.round(data[i] * (1 - blendOpacity) + rgb.r * blendOpacity);
      data[i + 1] = Math.round(data[i + 1] * (1 - blendOpacity) + rgb.g * blendOpacity);
      data[i + 2] = Math.round(data[i + 2] * (1 - blendOpacity) + rgb.b * blendOpacity);
    }
  }
  
  highResCtx.putImageData(imgData, 0, 0);
  
  // 8. Convert high-res canvas to a blob and show it in the main global Result panel
  highResCanvas.toBlob((blob) => {
    currentBlob = blob;
    showResult(blob);
  }, "image/png");
  
  // Cleanup
  inputTensor.delete();
  cpuTensor.delete();
  outputTensor.delete();
}

function preprocessCanvasToFloat32Custom(canvas) {
  const ctx = canvas.getContext("2d");
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imgData.data;
  const float32Array = new Float32Array(canvas.width * canvas.height * 3);
  let targetIndex = 0;
  for (let i = 0; i < data.length; i += 4) {
    float32Array[targetIndex++] = data[i] / 255.0;
    float32Array[targetIndex++] = data[i + 1] / 255.0;
    float32Array[targetIndex++] = data[i + 2] / 255.0;
  }
  return float32Array;
}

function hexToRgb(hex) {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : { r: 255, g: 0, b: 0 };
}
