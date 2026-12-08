let cachedPipeline = null;
let cachedModelId = null;

/**
 * Extracts mono 16kHz Float32Array audio from any browser-supported video/audio file.
 */
async function extractAudio16kHz(file) {
  const arrayBuffer = await file.arrayBuffer();
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const decoded = await audioCtx.decodeAudioData(arrayBuffer);

  const targetRate = 16000;
  const frameCount = Math.ceil(decoded.duration * targetRate);
  const offlineCtx = new OfflineAudioContext(1, frameCount, targetRate);

  const source = offlineCtx.createBufferSource();
  source.buffer = decoded;
  source.connect(offlineCtx.destination);
  source.start(0);

  const rendered = await offlineCtx.startRendering();
  await audioCtx.close();
  return rendered.getChannelData(0);
}

/**
 * Runs OpenAI Whisper locally inside the browser via Transformers.js (100% Free).
 */
export async function transcribeWithBrowserWhisper(file, modelId, onProgress) {
  onProgress?.('Extracting audio track...', 8);
  const audioFloat32 = await extractAudio16kHz(file);

  if (!cachedPipeline || cachedModelId !== modelId) {
    onProgress?.('Loading Transformers.js AI engine...', 15);
    const { pipeline, env } = await import(
      'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1'
    );
    env.allowLocalModels = false;

    cachedPipeline = await pipeline('automatic-speech-recognition', modelId, {
      dtype: 'q8',
      device: 'wasm',
      progress_callback: (info) => {
        if (info.status === 'progress' && typeof info.progress === 'number') {
          const pct = Math.min(82, 15 + Math.round(info.progress * 0.67));
          onProgress?.(`Downloading AI model (${Math.round(info.progress)}%)...`, pct);
        }
      }
    });
    cachedModelId = modelId;
  }

  onProgress?.('Transcribing speech with word-level timestamps...', 86);
  const output = await cachedPipeline(audioFloat32, {
    chunk_length_s: 30,
    stride_length_s: 5,
    return_timestamps: 'word'
  });

  onProgress?.('Formatting kinetic captions...', 98);
  const chunks = output?.chunks || [];
  const words = chunks
    .map((chunk, idx) => {
      const text = (chunk.text || '').trim();
      const start = Array.isArray(chunk.timestamp) ? chunk.timestamp[0] ?? 0 : 0;
      const end =
        Array.isArray(chunk.timestamp) && chunk.timestamp[1] != null
          ? chunk.timestamp[1]
          : start + 0.35;

      return {
        id: `w-${idx}-${Date.now()}`,
        word: text,
        start: Number(start.toFixed(2)),
        end: Number(Math.max(start + 0.08, end).toFixed(2)),
        highlight: false
      };
    })
    .filter((w) => w.word.length > 0);

  onProgress?.('Done!', 100);
  return words;
}

/**
 * Splits a pasted script evenly across the video's duration based on character weight.
 */
export function generateTimestampsFromScript(scriptText, totalDuration) {
  const rawWords = scriptText
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);

  if (rawWords.length === 0) return [];

  const safeDuration = Math.max(1, totalDuration - 0.2);
  const startOffset = 0.1;
  const totalChars = rawWords.reduce((sum, w) => sum + Math.max(2, w.length), 0);

  let cursor = startOffset;
  return rawWords.map((word, idx) => {
    const weight = Math.max(2, word.length) / totalChars;
    const dur = Math.max(0.14, weight * safeDuration);
    const start = cursor;
    const end = Math.min(totalDuration, start + dur);
    cursor = end;

    return {
      id: `sw-${idx}-${Date.now()}`,
      word,
      start: Number(start.toFixed(2)),
      end: Number(end.toFixed(2)),
      highlight: false
    };
  });
}
