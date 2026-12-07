export interface BackendConfig {
  apiUrl: string;
  token: string;
  isConnected: boolean;
  isChecking: boolean;
  latencyMs?: number;
  lastChecked?: number;
  error?: string;
  models?: string[];
  defaultModel?: string;
}

export type AudioMode = "reference" | "cover" | "repaint";

/** Audio sent by the user. The file itself is kept in the browser under `id`. */
export interface SourceAudio {
  id: string;
  name: string;
  duration: number; // seconds
  mode: AudioMode;
  strength: number; // cover only: 0..1, how closely melody and rhythm are followed
  arrangement?: number; // cover only: 0..1, how much of the original instruments/sound is kept
  start: number; // repaint only
  end: number; // repaint only
}

export type VoiceChoice = "auto" | "female" | "male";

export interface GenerationParams {
  source?: SourceAudio;
  voice?: VoiceChoice;
  /** English names of the selected instruments; empty = the model chooses */
  instruments?: string[];
  prompt: string;
  lyrics: string;
  isInstrumental: boolean;
  duration: number; // in seconds
  /** true (default): the length comes from the lyrics, so the whole text fits */
  autoDuration?: boolean;
  batchSize: number; // 1 to 4
  model: string;
  inferenceSteps: number;
  guidanceScale: number;
  seed: number;
  useRandomSeed: boolean;
  bpm?: number;
  keyScale: string;
  timeSignature: string;
  vocalLanguage: string;
  audioFormat: string;
  thinking: boolean; // LM codes mode
}

export interface GenerationResult {
  id: string;
  taskId: string;
  variationIndex: number;
  fileUrl: string; // full playable URL
  audioPath: string; // raw path
  prompt: string;
  lyrics: string;
  duration: number;
  bpm?: number;
  keyScale?: string;
  timeSignature?: string;
  seed?: string;
  model?: string;
  createdAt: number;
  /** true when the audio is saved inside the browser (survives Colab shutting down) */
  saved?: boolean;
}

export interface GenerationTask {
  id: string;
  taskId: string;
  prompt: string;
  lyrics: string;
  status: "queued" | "running" | "succeeded" | "failed";
  queuePosition?: number;
  createdAt: number;
  duration: number;
  batchSize: number;
  results: GenerationResult[];
  error?: string;
  /** Full server log of the failure, so the user can copy it */
  errorDetail?: string;
  /** Parameters used, so a failed/lost song can be retried */
  params?: GenerationParams;
  progress?: number;
  stage?: string;
  /** Consecutive polls where the server did not know this task */
  missing?: number;
}

export interface ApiResponse<T = any> {
  data: T;
  code: number;
  error: string | null;
  timestamp: number;
  extra?: any;
}

export interface ServerStats {
  jobs: {
    total: number;
    queued: number;
    running: number;
    succeeded: number;
    failed: number;
  };
  queue_size: number;
  queue_maxsize: number;
  avg_job_seconds: number;
}

export interface RandomSampleData {
  caption: string;
  lyrics: string;
  bpm?: number;
  key_scale?: string;
  time_signature?: string;
  duration?: number;
  vocal_language?: string;
}
