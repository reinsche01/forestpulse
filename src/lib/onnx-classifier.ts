export interface ClassPrediction {
  label: string;
  probability: number;
}

export interface EdgeInferenceResult {
  predictedClass: string;
  confidence: number;
  probabilities: ClassPrediction[];
  inferenceTimeMs: number;
  rawImageBytes: number;
  transmittedBytes: number;
  compressedThumbnailBase64: string | null;
  engineMode: "ONNX_LIVE" | "SIMULATION_FALLBACK";
  modelFileUsed: string;
}

const DEFAULT_LABELS = ["Hutan_Normal", "Tebangan_Kayu", "Truk_Alat_Berat"];
const IMAGENET_MEAN = [0.485, 0.456, 0.406];
const IMAGENET_STD = [0.229, 0.224, 0.225];
const TELEMETRY_OVERHEAD_BYTES = 240;

type OrtSession = import("onnxruntime-web/wasm").InferenceSession;

let cachedSession: OrtSession | null = null;
let cachedLabels: string[] | null = null;
let cachedModelName = "simulation-heuristic-v1";
let checkedModelAvailability = false;

function softmax(logits: Float32Array): number[] {
  let max = -Infinity;
  for (let i = 0; i < logits.length; i++) {
    if (logits[i] > max) max = logits[i];
  }
  const exps = new Array<number>(logits.length);
  let sum = 0;
  for (let i = 0; i < logits.length; i++) {
    const val = Math.exp(logits[i] - max);
    exps[i] = val;
    sum += val;
  }
  return exps.map((v) => v / (sum || 1));
}

async function loadImageElement(file: File): Promise<HTMLImageElement> {
  const objectUrl = URL.createObjectURL(file);
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Gagal membaca file gambar"));
      img.src = objectUrl;
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Extracts PyTorch-compatible NCHW [1, 3, 224, 224] Float32 tensor
 * normalized with ImageNet mean/std from an image element.
 */
function preprocessImageForPyTorch(img: HTMLImageElement): {
  tensorData: Float32Array;
  greenRatio: number;
  brownRatio: number;
  metallicScore: number;
} {
  const size = 224;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context tidak tersedia");

  ctx.drawImage(img, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);
  const totalPixels = size * size;
  const floatData = new Float32Array(3 * totalPixels);

  let greenCount = 0;
  let brownCount = 0;
  let neutralDarkMetal = 0;

  for (let i = 0; i < totalPixels; i++) {
    const offset = i * 4;
    const r = data[offset] / 255;
    const g = data[offset + 1] / 255;
    const b = data[offset + 2] / 255;

    floatData[i] = (r - IMAGENET_MEAN[0]) / IMAGENET_STD[0];
    floatData[totalPixels + i] = (g - IMAGENET_MEAN[1]) / IMAGENET_STD[1];
    floatData[2 * totalPixels + i] = (b - IMAGENET_MEAN[2]) / IMAGENET_STD[2];

    if (g > r * 1.08 && g > b * 1.08 && g > 0.18) greenCount++;
    else if (r > g && g >= b && r > 0.25 && r - b > 0.08) brownCount++;
    if (Math.abs(r - g) < 0.07 && Math.abs(g - b) < 0.07 && r > 0.15 && r < 0.78) {
      neutralDarkMetal++;
    }
  }

  return {
    tensorData: floatData,
    greenRatio: greenCount / totalPixels,
    brownRatio: brownCount / totalPixels,
    metallicScore: neutralDarkMetal / totalPixels,
  };
}

/**
 * Compresses threat evidence images on the client so only lightweight thumbnails (~15-25 KB)
 * are transmitted to Supabase instead of multi-megabyte raw camera frames.
 */
function compressThumbnail(img: HTMLImageElement, maxWidth = 320, quality = 0.6): string {
  const scale = Math.min(1, maxWidth / (img.width || maxWidth));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL("image/jpeg", quality);
}

async function tryLoadOnnxModel(): Promise<{
  session: OrtSession | null;
  labels: string[];
  modelName: string;
}> {
  if (checkedModelAvailability) {
    return {
      session: cachedSession,
      labels: cachedLabels ?? DEFAULT_LABELS,
      modelName: cachedModelName,
    };
  }

  checkedModelAvailability = true;

  try {
    const labelsRes = await fetch("/model/labels.json", { cache: "no-store" });
    if (labelsRes.ok) {
      const parsed = (await labelsRes.json()) as unknown;
      if (Array.isArray(parsed) && parsed.every((item) => typeof item === "string")) {
        cachedLabels = parsed;
      }
    }
  } catch {
    cachedLabels = DEFAULT_LABELS;
  }

  const candidateModels = ["/model/forestpulse_int8.onnx", "/model/forestpulse_fp32.onnx"];

  for (const modelPath of candidateModels) {
    try {
      const head = await fetch(modelPath, { method: "HEAD" });
      if (!head.ok) continue;

      const ort = await import("onnxruntime-web/wasm");
      const ortVersion = ort.env.versions?.web ?? "1.31.1";
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.wasmPaths = {
        wasm: `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ortVersion}/dist/ort-wasm-simd-threaded.wasm`,
      };

      const session = await ort.InferenceSession.create(modelPath, {
        executionProviders: ["wasm"],
      });

      cachedSession = session;
      cachedModelName = modelPath.split("/").pop() ?? "forestpulse.onnx";
      return {
        session: cachedSession,
        labels: cachedLabels ?? DEFAULT_LABELS,
        modelName: cachedModelName,
      };
    } catch (err) {
      console.warn(`[ForestPulse ONNX] Gagal memuat ${modelPath}:`, err);
    }
  }

  return {
    session: null,
    labels: cachedLabels ?? DEFAULT_LABELS,
    modelName: "simulation-heuristic-v1",
  };
}

function runFallbackSimulation(
  fileName: string,
  stats: { greenRatio: number; brownRatio: number; metallicScore: number },
  labels: string[]
): ClassPrediction[] {
  const lower = fileName.toLowerCase();
  let scores: Record<string, number> = {
    Hutan_Normal: 0.25 + stats.greenRatio * 0.9,
    Tebangan_Kayu: 0.2 + stats.brownRatio * 0.95,
    Truk_Alat_Berat: 0.2 + stats.metallicScore * 0.85,
  };

  if (lower.includes("truck") || lower.includes("truk") || lower.includes("excavator") || lower.includes("alat")) {
    scores = { Hutan_Normal: 0.04, Tebangan_Kayu: 0.09, Truk_Alat_Berat: 0.87 };
  } else if (lower.includes("log") || lower.includes("kayu") || lower.includes("tebang") || lower.includes("stump")) {
    scores = { Hutan_Normal: 0.05, Tebangan_Kayu: 0.88, Truk_Alat_Berat: 0.07 };
  } else if (lower.includes("forest") || lower.includes("hutan") || lower.includes("normal") || lower.includes("trail")) {
    scores = { Hutan_Normal: 0.91, Tebangan_Kayu: 0.05, Truk_Alat_Berat: 0.04 };
  } else {
    const total = Object.values(scores).reduce((a, b) => a + b, 0) || 1;
    for (const k of Object.keys(scores)) {
      scores[k] = scores[k] / total;
    }
  }

  return labels
    .map((label) => ({
      label,
      probability: Number((scores[label] ?? 0.05).toFixed(4)),
    }))
    .sort((a, b) => b.probability - a.probability);
}

/**
 * Runs image classification directly inside the browser.
 * Uses ONNX Runtime Web when public/model/forestpulse_int8.onnx (or fp32) exists,
 * otherwise runs deterministic simulation mode so the app remains testable before training.
 */
export async function classifyImageAtEdge(file: File): Promise<EdgeInferenceResult> {
  const start = performance.now();
  const img = await loadImageElement(file);
  const { tensorData, greenRatio, brownRatio, metallicScore } = preprocessImageForPyTorch(img);
  const { session, labels, modelName } = await tryLoadOnnxModel();

  let probabilities: ClassPrediction[];
  let engineMode: "ONNX_LIVE" | "SIMULATION_FALLBACK" = "SIMULATION_FALLBACK";

  if (session) {
    const ort = await import("onnxruntime-web/wasm");
    const inputName = session.inputNames[0] ?? "input";
    const outputName = session.outputNames[0] ?? "logits";
    const inputTensor = new ort.Tensor("float32", tensorData, [1, 3, 224, 224]);
    const outputs = await session.run({ [inputName]: inputTensor });
    const rawLogits = outputs[outputName].data as Float32Array;
    const probs = softmax(rawLogits);

    probabilities = labels
      .map((label, idx) => ({
        label,
        probability: Number((probs[idx] ?? 0).toFixed(4)),
      }))
      .sort((a, b) => b.probability - a.probability);
    engineMode = "ONNX_LIVE";
  } else {
    probabilities = runFallbackSimulation(
      file.name,
      { greenRatio, brownRatio, metallicScore },
      labels
    );
  }

  const inferenceTimeMs = Number((performance.now() - start).toFixed(2));
  const top = probabilities[0];
  const isNormal = top.label === "Hutan_Normal";

  let compressedThumbnailBase64: string | null = null;
  let transmittedBytes = TELEMETRY_OVERHEAD_BYTES;

  if (!isNormal) {
    compressedThumbnailBase64 = compressThumbnail(img);
    transmittedBytes = TELEMETRY_OVERHEAD_BYTES + compressedThumbnailBase64.length;
  }

  return {
    predictedClass: top.label,
    confidence: top.probability,
    probabilities,
    inferenceTimeMs,
    rawImageBytes: file.size,
    transmittedBytes,
    compressedThumbnailBase64,
    engineMode,
    modelFileUsed: modelName,
  };
}
