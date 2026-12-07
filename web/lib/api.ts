import {
  ApiResponse,
  BackendConfig,
  GenerationParams,
  GenerationResult,
  RandomSampleData,
  ServerStats,
} from "./types";
import { buildCaption } from "./caption";
import { effectiveDuration } from "./lyrics";

export const DEFAULT_ARRANGEMENT = 0.4;

export function normalizeBaseUrl(url: string): string {
  let cleaned = url.trim();
  if (!cleaned) return "";
  if (!cleaned.startsWith("http://") && !cleaned.startsWith("https://")) {
    cleaned = "https://" + cleaned;
  }
  return cleaned.replace(/\/+$/, "");
}

function getHeaders(token?: string): HeadersInit {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
    headers["x-api-key"] = token;
  }
  return headers;
}

export async function checkHealth(
  apiUrl: string,
  token?: string
): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
  const base = normalizeBaseUrl(apiUrl);
  if (!base) {
    return { ok: false, latencyMs: 0, error: "API URL is required" };
  }

  const start = performance.now();
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    const tokenQuery = token ? `?token=${encodeURIComponent(token)}` : "";
    const resp = await fetch(`${base}/health${tokenQuery}`, {
      method: "GET",
      headers: getHeaders(token),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    const latencyMs = Math.round(performance.now() - start);

    if (!resp.ok) {
      if (resp.status === 401) {
        return { ok: false, latencyMs, error: "Token inválido. Use o token mostrado pelo Colab." };
      }
      return {
        ok: false,
        latencyMs,
        error: `Server returned HTTP ${resp.status}: ${resp.statusText}`,
      };
    }

    const data: ApiResponse = await resp.json();
    if (data.code && data.code !== 200) {
      return { ok: false, latencyMs, error: data.error || `Error code ${data.code}` };
    }

    return { ok: true, latencyMs };
  } catch (err: any) {
    const latencyMs = Math.round(performance.now() - start);
    let message = err.message || "Failed to reach server";
    if (err.name === "AbortError") {
      message = "O servidor demorou para responder (10 s).";
    } else if (message.includes("Failed to fetch") || message.includes("NetworkError")) {
      message = "Sem resposta do Colab. Ele está ligado? O endereço pode ter mudado.";
    }
    return { ok: false, latencyMs, error: message };
  }
}

export async function fetchAvailableModels(
  apiUrl: string,
  token?: string
): Promise<{ models: string[]; defaultModel: string }> {
  const base = normalizeBaseUrl(apiUrl);
  if (!base) return { models: [], defaultModel: "acestep-v15-turbo" };

  try {
    const tokenQuery = token ? `?token=${encodeURIComponent(token)}` : "";
    const resp = await fetch(`${base}/v1/models${tokenQuery}`, {
      method: "GET",
      headers: getHeaders(token),
    });

    if (resp.ok) {
      const json: ApiResponse<{
        models: Array<{ name: string; is_default: boolean }>;
        default_model: string;
      }> = await resp.json();

      if (json.data && json.data.models) {
        const names = json.data.models.map((m) => m.name);
        return {
          models: names,
          defaultModel: json.data.default_model || names[0] || "acestep-v15-turbo",
        };
      }
    }
  } catch (e) {
    console.warn("Could not fetch models from /v1/models, falling back to defaults:", e);
  }

  return {
    models: ["acestep-v15-turbo", "acestep-v15-base"],
    defaultModel: "acestep-v15-turbo",
  };
}

export async function fetchServerStats(
  apiUrl: string,
  token?: string
): Promise<ServerStats | null> {
  const base = normalizeBaseUrl(apiUrl);
  if (!base) return null;

  try {
    const tokenQuery = token ? `?token=${encodeURIComponent(token)}` : "";
    const resp = await fetch(`${base}/v1/stats${tokenQuery}`, {
      method: "GET",
      headers: getHeaders(token),
    });
    if (resp.ok) {
      const json: ApiResponse<ServerStats> = await resp.json();
      return json.data || null;
    }
  } catch (e) {
    // silently ignore stats error
  }
  return null;
}

/**
 * Turns the two Cover sliders (0..1) into ACE-Step's settings.
 * - melody -> audio_cover_strength: share of the steps guided by the original's melody and rhythm;
 *   below 1 the model drops that guide for the final steps.
 * - arrangement -> cover_noise_strength: starts from the uploaded sound instead of pure noise.
 *   The higher it is, the more the original instruments are copied and the less the style text counts.
 * - starting from the audio skips the first steps, so we ask for more of them.
 */
export function coverSettings(melody: number, arrangement: number, steps: number) {
  const round = (n: number) => Math.round(n * 100) / 100;
  return {
    audio_cover_strength: round(melody),
    cover_noise_strength: round(arrangement * 0.3),
    inference_steps: Math.min(20, Math.max(16, steps)),
    shift: 3,
  };
}

export async function releaseGenerationTask(
  config: BackendConfig,
  params: GenerationParams,
  sourceFile?: Blob
): Promise<{ taskId: string; queuePosition?: number }> {
  const base = normalizeBaseUrl(config.apiUrl);
  if (!base) throw new Error("Backend API URL is not configured. Please open Settings.");

  const requestBody: Record<string, any> = {
    prompt: buildCaption(params),
    lyrics: params.isInstrumental ? "" : params.lyrics.trim(),
    audio_duration: effectiveDuration(params),
    batch_size: params.batchSize,
    inference_steps: params.inferenceSteps,
    guidance_scale: params.guidanceScale,
    use_random_seed: params.useRandomSeed,
    seed: params.useRandomSeed ? -1 : params.seed,
    thinking: params.thinking,
    audio_format: params.audioFormat || "mp3",
    vocal_language: params.vocalLanguage || "en",
    task_type: "text2music",
  };

  if (params.model) {
    requestBody.model = params.model;
  }
  if (params.bpm && params.bpm > 0) {
    requestBody.bpm = params.bpm;
  }
  if (params.keyScale && params.keyScale !== "auto") {
    requestBody.key_scale = params.keyScale;
  }
  if (params.timeSignature && params.timeSignature !== "auto") {
    requestBody.time_signature = params.timeSignature;
  }

  const tokenQuery = config.token ? `?token=${encodeURIComponent(config.token)}` : "";
  let headers = getHeaders(config.token) as Record<string, string>;
  let body: BodyInit;

  const source = params.source;
  if (source) {
    if (!sourceFile) throw new Error("O arquivo de áudio não está mais disponível. Envie de novo.");
    if (source.mode !== "reference") {
      requestBody.task_type = source.mode;
      requestBody.thinking = false;
      delete requestBody.audio_duration; // length comes from the uploaded audio
    }
    if (source.mode === "cover") Object.assign(requestBody, coverSettings(source.strength, source.arrangement ?? DEFAULT_ARRANGEMENT, params.inferenceSteps));
    if (source.mode === "repaint") {
      requestBody.repainting_start = source.start;
      requestBody.repainting_end = source.end;
    }
    // Files go as multipart; the browser sets the Content-Type with its boundary
    const form = new FormData();
    Object.entries(requestBody).forEach(([k, v]) => form.append(k, String(v)));
    form.append(source.mode === "reference" ? "ref_audio" : "src_audio", sourceFile, source.name);
    headers = { ...headers };
    delete headers["Content-Type"];
    body = form;
  } else {
    body = JSON.stringify(requestBody);
  }

  const resp = await fetch(`${base}/release_task${tokenQuery}`, {
    method: "POST",
    headers,
    body,
  });

  if (!resp.ok) {
    const text = await resp.text();
    let errorDetail = `HTTP ${resp.status}: ${resp.statusText}`;
    try {
      const errJson = JSON.parse(text);
      errorDetail = errJson.error || errJson.detail || errorDetail;
    } catch {}
    throw new Error(`Failed to create task: ${errorDetail}`);
  }

  const json: ApiResponse<{
    task_id: string;
    status: string;
    queue_position?: number;
  }> = await resp.json();

  if (json.code && json.code !== 200) {
    throw new Error(json.error || `Task submission rejected with code ${json.code}`);
  }

  return {
    taskId: json.data.task_id,
    queuePosition: json.data.queue_position,
  };
}

/** Reason of a failed song, read from the Colab log. Empty with older notebooks. */
async function fetchJobError(base: string, token: string, taskId: string): Promise<{ error?: string; detail?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const resp = await fetch(`${base}/colab/error/${encodeURIComponent(taskId)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      signal: controller.signal,
    });
    if (!resp.ok) return {};
    return (await resp.json())?.data || {};
  } catch {
    return {};
  } finally {
    clearTimeout(timer);
  }
}

export async function queryTaskStatus(
  config: BackendConfig,
  taskId: string
): Promise<{
  status: "queued" | "running" | "succeeded" | "failed";
  results: GenerationResult[];
  error?: string;
  errorDetail?: string;
  /** false when the server no longer knows this task (e.g. Colab restarted) */
  found: boolean;
  progress?: number;
  stage?: string;
}> {
  const base = normalizeBaseUrl(config.apiUrl);
  if (!base) throw new Error("API URL missing");

  const tokenQuery = config.token ? `?token=${encodeURIComponent(config.token)}` : "";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  let resp: Response;
  try {
    resp = await fetch(`${base}/query_result${tokenQuery}`, {
      method: "POST",
      headers: getHeaders(config.token),
      body: JSON.stringify({ task_id_list: [taskId] }),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }

  if (!resp.ok) {
    throw new Error(`Query failed: HTTP ${resp.status} ${resp.statusText}`);
  }

  const json: ApiResponse<
    Array<{
      task_id: string;
      status: number; // 0 = queued/running, 1 = succeeded, 2 = failed
      result?: string; // JSON string with array of outputs
    }>
  > = await resp.json();

  if (!json.data || json.data.length === 0) {
    return { status: "running", results: [], found: false };
  }

  const raw = json.data[0] as any;
  // The server answers unknown task ids with an empty, status-less entry
  const known = raw && (raw.result || raw.progress_text || raw.status === 1 || raw.status === 2);
  if (!known) {
    return { status: "running", results: [], found: false };
  }

  const taskData = raw;

  if (taskData.status === 2) {
    // Try to surface the server's own reason
    let reason = "";
    try {
      const parsed = taskData.result ? JSON.parse(taskData.result) : null;
      const first = Array.isArray(parsed) ? parsed[0] : parsed;
      reason = String(first?.error || first?.message || "").trim();
    } catch {}
    if (!reason) reason = String(taskData.error || "").trim();
    // The notebook's proxy reads the real reason from the Colab log
    const log = await fetchJobError(base, config.token, taskId);
    if (log.error) reason = log.error;
    const errorDetail = log.detail || String(taskData.progress_text || "").trim() || undefined;
    if (/NaN or Inf latents/i.test(reason)) {
      reason = "erro NaN na placa do Colab. Troque para A100 ou L4.";
    } else if (/out of memory/i.test(reason)) {
      reason = "a GPU do Colab ficou sem memória. Tente uma duração menor ou 1 versão.";
    }
    return {
      status: "failed",
      found: true,
      results: [],
      error: reason
        ? `Falhou no servidor: ${reason.slice(0, 160)}`
        : "Falhou no servidor do Colab. Reinicie o Colab com o notebook atualizado para ver o motivo aqui.",
      errorDetail,
    };
  }

  if (taskData.status === 0) {
    let progress: number | undefined;
    let stage: string | undefined;
    try {
      const parsed = taskData.result ? JSON.parse(taskData.result) : null;
      const first = Array.isArray(parsed) ? parsed[0] : parsed;
      if (typeof first?.progress === "number") progress = first.progress;
      if (first?.stage) stage = String(first.stage);
    } catch {}
    return { status: "running", results: [], found: true, progress, stage };
  }

  // Status is 1 -> Succeeded!
  const results: GenerationResult[] = [];
  if (taskData.result) {
    try {
      const parsed = JSON.parse(taskData.result);
      if (Array.isArray(parsed)) {
        parsed.forEach((item: any, idx: number) => {
          const rawFile = item.file || "";
          let fileUrl = rawFile;
          // Build absolute URL if rawFile is a relative path
          if (rawFile.startsWith("/")) {
            fileUrl = `${base}${rawFile}`;
          } else if (!rawFile.startsWith("http")) {
            fileUrl = `${base}/v1/audio?path=${encodeURIComponent(rawFile)}`;
          }

          // Append token parameter so audio element can stream authenticated
          if (config.token && !fileUrl.includes("token=")) {
            const separator = fileUrl.includes("?") ? "&" : "?";
            fileUrl += `${separator}token=${encodeURIComponent(config.token)}`;
          }

          results.push({
            id: `${taskId}-${idx}`,
            taskId,
            variationIndex: idx + 1,
            fileUrl,
            audioPath: rawFile,
            prompt: item.prompt || "",
            lyrics: item.lyrics || "",
            duration: item.metas?.duration || 0,
            bpm: item.metas?.bpm,
            keyScale: item.metas?.keyscale,
            timeSignature: item.metas?.timesignature,
            seed: item.seed_value,
            model: item.dit_model,
            createdAt: Date.now(),
          });
        });
      }
    } catch (e) {
      console.error("Error parsing task result JSON string:", e);
    }
  }

  return {
    status: "succeeded",
    found: true,
    results,
  };
}

export async function requestRandomSample(
  config: BackendConfig,
  sampleType: "simple_mode" | "custom_mode" = "simple_mode"
): Promise<RandomSampleData> {
  const base = normalizeBaseUrl(config.apiUrl);
  if (!base) throw new Error("API URL not configured");

  const tokenQuery = config.token ? `?token=${encodeURIComponent(config.token)}` : "";
  const resp = await fetch(`${base}/create_random_sample${tokenQuery}`, {
    method: "POST",
    headers: getHeaders(config.token),
    body: JSON.stringify({ sample_type: sampleType }),
  });

  if (!resp.ok) {
    throw new Error(`Sample request failed: HTTP ${resp.status}`);
  }

  const json: ApiResponse<RandomSampleData> = await resp.json();
  if (json.code !== 200 || !json.data) {
    throw new Error(json.error || "Failed to generate random sample");
  }

  return json.data;
}

export async function requestFormatInput(
  config: BackendConfig,
  prompt: string,
  lyrics: string,
  duration?: number
): Promise<{ caption: string; lyrics: string; bpm?: number; key_scale?: string; time_signature?: string }> {
  const base = normalizeBaseUrl(config.apiUrl);
  if (!base) throw new Error("API URL not configured");

  const paramObj: Record<string, any> = {};
  if (duration) paramObj.duration = duration;

  const tokenQuery = config.token ? `?token=${encodeURIComponent(config.token)}` : "";
  const resp = await fetch(`${base}/format_input${tokenQuery}`, {
    method: "POST",
    headers: getHeaders(config.token),
    body: JSON.stringify({
      prompt,
      lyrics,
      param_obj: JSON.stringify(paramObj),
    }),
  });

  if (!resp.ok) {
    throw new Error(`Format request failed: HTTP ${resp.status}`);
  }

  const json: ApiResponse<{
    caption: string;
    lyrics: string;
    bpm?: number;
    key_scale?: string;
    time_signature?: string;
  }> = await resp.json();

  if (json.code !== 200 || !json.data) {
    throw new Error(json.error || "Failed to format input");
  }

  return json.data;
}
