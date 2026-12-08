import { CAPTION_PRESETS } from './presets.js';
import { renderCaptionFrame } from './renderer.js';
import {
  transcribeWithBrowserWhisper,
  generateTimestampsFromScript
} from './transcriber.js';
import { exportCaptionedMP4 } from './exporter.js';

const state = {
  videoFile: null,
  words: [],
  settings: {
    presetId: 'hormozi',
    fontFamily: "'Montserrat', sans-serif",
    fontSize: 64,
    posY: 75,
    wordsPerLine: 3,
    primaryColor: '#FFFFFF',
    highlightColor: '#FFE600',
    strokeColor: '#000000',
    uppercase: true,
    bounce: true,
    shadow: true
  },
  exportAbortController: null
};

// DOM Elements
const videoInput = document.getElementById('videoInput');
const sourceVideo = document.getElementById('sourceVideo');
const previewCanvas = document.getElementById('previewCanvas');
const ctx = previewCanvas.getContext('2d');
const dropZone = document.getElementById('dropZone');
const canvasWrapper = document.getElementById('canvasWrapper');

const btnLoadDemo = document.getElementById('btnLoadDemo');
const btnDropDemo = document.getElementById('btnDropDemo');
const btnExport = document.getElementById('btnExport');
const btnPlayPause = document.getElementById('btnPlayPause');
const btnMute = document.getElementById('btnMute');
const timelineSlider = document.getElementById('timelineSlider');
const timeDisplay = document.getElementById('timeDisplay');

const whisperModel = document.getElementById('whisperModel');
const btnTranscribe = document.getElementById('btnTranscribe');
const aiProgressBox = document.getElementById('aiProgressBox');
const aiStatusText = document.getElementById('aiStatusText');
const aiProgressFill = document.getElementById('aiProgressFill');
const aiPercentText = document.getElementById('aiPercentText');

const scriptInput = document.getElementById('scriptInput');
const btnSyncScript = document.getElementById('btnSyncScript');
const wordEditorList = document.getElementById('wordEditorList');
const wordCountBadge = document.getElementById('wordCountBadge');
const presetGrid = document.getElementById('presetGrid');

// Style inputs
const fontFamilySelect = document.getElementById('fontFamilySelect');
const fontSizeSlider = document.getElementById('fontSizeSlider');
const fontSizeVal = document.getElementById('fontSizeVal');
const posYSlider = document.getElementById('posYSlider');
const posYVal = document.getElementById('posYVal');
const wordsPerLineSlider = document.getElementById('wordsPerLineSlider');
const wordsPerLineVal = document.getElementById('wordsPerLineVal');
const primaryColorInput = document.getElementById('primaryColorInput');
const highlightColorInput = document.getElementById('highlightColorInput');
const strokeColorInput = document.getElementById('strokeColorInput');
const uppercaseToggle = document.getElementById('uppercaseToggle');
const bounceToggle = document.getElementById('bounceToggle');
const shadowToggle = document.getElementById('shadowToggle');

// Export modal
const exportModal = document.getElementById('exportModal');
const exportStatusText = document.getElementById('exportStatusText');
const exportProgressFill = document.getElementById('exportProgressFill');
const exportPercentText = document.getElementById('exportPercentText');
const btnCancelExport = document.getElementById('btnCancelExport');

function formatTime(sec) {
  if (!Number.isFinite(sec)) return '00:00.0';
  const mins = Math.floor(sec / 60);
  const rem = (sec % 60).toFixed(1).padStart(4, '0');
  return `${String(mins).padStart(2, '0')}:${rem}`;
}

/* ---------------- Render Loop ---------------- */
function renderLoop() {
  if (!previewCanvas.classList.contains('hidden')) {
    const w = previewCanvas.width;
    const h = previewCanvas.height;
    ctx.clearRect(0, 0, w, h);

    if (sourceVideo.readyState >= 2) {
      ctx.drawImage(sourceVideo, 0, 0, w, h);
    }

    renderCaptionFrame(
      ctx,
      w,
      h,
      sourceVideo.currentTime || 0,
      state.words,
      state.settings
    );

    if (!sourceVideo.paused) {
      timelineSlider.value = sourceVideo.currentTime;
      timeDisplay.textContent = `${formatTime(sourceVideo.currentTime)} / ${formatTime(sourceVideo.duration)}`;
      highlightActiveWordChip(sourceVideo.currentTime);
    }
  }
  requestAnimationFrame(renderLoop);
}
requestAnimationFrame(renderLoop);

/* ---------------- Video Loading ---------------- */
function loadVideoBlob(blob, fileObj = null) {
  state.videoFile = fileObj;
  const url = URL.createObjectURL(blob);
  sourceVideo.src = url;
  sourceVideo.load();

  sourceVideo.onloadedmetadata = () => {
    previewCanvas.width = sourceVideo.videoWidth || 720;
    previewCanvas.height = sourceVideo.videoHeight || 1280;
    dropZone.classList.add('hidden');
    previewCanvas.classList.remove('hidden');

    timelineSlider.max = sourceVideo.duration;
    timelineSlider.value = 0;
    timelineSlider.disabled = false;
    btnPlayPause.disabled = false;
    btnMute.disabled = false;
    btnExport.disabled = false;
    btnSyncScript.disabled = false;
    btnTranscribe.disabled = !fileObj;

    timeDisplay.textContent = `00:00.0 / ${formatTime(sourceVideo.duration)}`;
  };
}

videoInput.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (file) {
    loadVideoBlob(file, file);
  }
});

// Drag & drop support
canvasWrapper.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('dragover');
});
canvasWrapper.addEventListener('dragleave', () => {
  dropZone.classList.remove('dragover');
});
canvasWrapper.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  const file = e.dataTransfer?.files?.[0];
  if (file) {
    loadVideoBlob(file, file);
  }
});

/* ---------------- Built-in Sample Demo Generator ---------------- */
async function createSampleDemoProject() {
  const demoCanvas = document.createElement('canvas');
  demoCanvas.width = 720;
  demoCanvas.height = 1280;
  const dCtx = demoCanvas.getContext('2d');

  const stream = demoCanvas.captureStream(30);
  const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
  const chunks = [];
  recorder.ondataavailable = (e) => chunks.push(e.data);

  const demoWords = [
    { id: 'd1', word: 'Stop', start: 0.2, end: 0.65, highlight: false },
    { id: 'd2', word: 'paying', start: 0.65, end: 1.15, highlight: false },
    { id: 'd3', word: 'monthly', start: 1.15, end: 1.7, highlight: true },
    { id: 'd4', word: 'fees', start: 1.7, end: 2.2, highlight: false },
    { id: 'd5', word: 'for', start: 2.2, end: 2.5, highlight: false },
    { id: 'd6', word: 'viral', start: 2.5, end: 3.1, highlight: true },
    { id: 'd7', word: 'captions.', start: 3.1, end: 3.85, highlight: false },
    { id: 'd8', word: 'Build', start: 4.0, end: 4.45, highlight: false },
    { id: 'd9', word: 'your', start: 4.45, end: 4.8, highlight: false },
    { id: 'd10', word: 'own', start: 4.8, end: 5.2, highlight: false },
    { id: 'd11', word: 'studio', start: 5.2, end: 5.8, highlight: true },
    { id: 'd12', word: '100%', start: 5.8, end: 6.4, highlight: true },
    { id: 'd13', word: 'free!', start: 6.4, end: 7.2, highlight: false }
  ];

  recorder.start();
  const durationSec = 7.4;
  const startTime = performance.now();

  await new Promise((resolve) => {
    function drawBg() {
      const elapsed = (performance.now() - startTime) / 1000;
      const grad = dCtx.createLinearGradient(0, 0, 720, 1280);
      grad.addColorStop(0, `hsl(${220 + elapsed * 18}, 65%, 18%)`);
      grad.addColorStop(1, '#09090b');
      dCtx.fillStyle = grad;
      dCtx.fillRect(0, 0, 720, 1280);

      // Animated decorative pulse rings
      dCtx.strokeStyle = 'rgba(255, 90, 54, 0.28)';
      dCtx.lineWidth = 4;
      dCtx.beginPath();
      dCtx.arc(360, 420, 110 + Math.sin(elapsed * 4) * 24, 0, Math.PI * 2);
      dCtx.stroke();

      dCtx.fillStyle = 'rgba(255,255,255,0.14)';
      dCtx.font = '700 26px Inter, sans-serif';
      dCtx.textAlign = 'center';
      dCtx.fillText('SAMPLE 9:16 REEL PREVIEW', 360, 428);

      if (elapsed < durationSec) {
        requestAnimationFrame(drawBg);
      } else {
        recorder.stop();
        resolve();
      }
    }
    drawBg();
  });

  await new Promise((r) => (recorder.onstop = r));
  const demoBlob = new Blob(chunks, { type: 'video/webm' });

  loadVideoBlob(demoBlob, null);
  state.words = demoWords;
  scriptInput.value = demoWords.map((w) => w.word).join(' ');
  renderWordEditor();
  setTimeout(() => {
    sourceVideo.loop = true;
    sourceVideo.play();
    btnPlayPause.textContent = '⏸';
  }, 200);
}

btnLoadDemo.addEventListener('click', createSampleDemoProject);
btnDropDemo.addEventListener('click', createSampleDemoProject);

/* ---------------- Playback Controls ---------------- */
btnPlayPause.addEventListener('click', () => {
  if (sourceVideo.paused) {
    sourceVideo.play();
    btnPlayPause.textContent = '⏸';
  } else {
    sourceVideo.pause();
    btnPlayPause.textContent = '▶';
  }
});

sourceVideo.addEventListener('ended', () => {
  btnPlayPause.textContent = '▶';
});

timelineSlider.addEventListener('input', () => {
  sourceVideo.currentTime = Number(timelineSlider.value);
  timeDisplay.textContent = `${formatTime(sourceVideo.currentTime)} / ${formatTime(sourceVideo.duration)}`;
  highlightActiveWordChip(sourceVideo.currentTime);
});

btnMute.addEventListener('click', () => {
  sourceVideo.muted = !sourceVideo.muted;
  btnMute.textContent = sourceVideo.muted ? '🔇' : '🔊';
});

document.addEventListener('keydown', (e) => {
  if (
    e.code === 'Space' &&
    document.activeElement.tagName !== 'INPUT' &&
    document.activeElement.tagName !== 'TEXTAREA' &&
    !btnPlayPause.disabled
  ) {
    e.preventDefault();
    btnPlayPause.click();
  }
});

/* ---------------- Tabs & AI Transcription ---------------- */
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach((c) => c.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.tab).classList.add('active');
  });
});

btnTranscribe.addEventListener('click', async () => {
  if (!state.videoFile) return;
  btnTranscribe.disabled = true;
  aiProgressBox.classList.remove('hidden');

  try {
    const words = await transcribeWithBrowserWhisper(
      state.videoFile,
      whisperModel.value,
      (status, pct) => {
        aiStatusText.textContent = status;
        aiProgressFill.style.width = `${pct}%`;
        aiPercentText.textContent = `${pct}%`;
      }
    );

    state.words = words;
    scriptInput.value = words.map((w) => w.word).join(' ');
    renderWordEditor();
  } catch (err) {
    console.error(err);
    alert(`Transcription error: ${err.message}`);
  } finally {
    btnTranscribe.disabled = false;
  }
});

btnSyncScript.addEventListener('click', () => {
  const text = scriptInput.value.trim();
  if (!text) return;
  const dur = sourceVideo.duration || 8;
  state.words = generateTimestampsFromScript(text, dur);
  renderWordEditor();
});

/* ---------------- Word Timeline Editor ---------------- */
function renderWordEditor() {
  wordCountBadge.textContent = `${state.words.length} words`;
  wordEditorList.innerHTML = '';

  if (state.words.length === 0) {
    wordEditorList.innerHTML =
      '<div class="empty-state">No words yet. Run AI Transcription or paste a script above.</div>';
    return;
  }

  state.words.forEach((item) => {
    const chip = document.createElement('div');
    chip.className = `word-chip${item.highlight ? ' starred' : ''}`;
    chip.dataset.id = item.id;
    chip.title = `${item.start}s → ${item.end}s`;

    const input = document.createElement('input');
    input.type = 'text';
    input.value = item.word;
    input.style.width = `${Math.max(2.5, item.word.length + 1)}ch`;

    input.addEventListener('focus', () => {
      sourceVideo.currentTime = item.start;
    });

    input.addEventListener('input', (e) => {
      item.word = e.target.value;
      input.style.width = `${Math.max(2.5, item.word.length + 1)}ch`;
    });

    const starBtn = document.createElement('button');
    starBtn.type = 'button';
    starBtn.className = 'star-btn';
    starBtn.textContent = '⭐';
    starBtn.title = 'Force highlight color on this word';
    starBtn.addEventListener('click', () => {
      item.highlight = !item.highlight;
      chip.classList.toggle('starred', item.highlight);
    });

    chip.appendChild(input);
    chip.appendChild(starBtn);
    wordEditorList.appendChild(chip);
  });
}

function highlightActiveWordChip(t) {
  const chips = wordEditorList.querySelectorAll('.word-chip');
  state.words.forEach((w, idx) => {
    const chip = chips[idx];
    if (!chip) return;
    const active = t >= w.start - 0.03 && t <= w.end + 0.04;
    chip.classList.toggle('active', active);
  });
}

/* ---------------- Presets & Style Controls ---------------- */
function renderPresets() {
  presetGrid.innerHTML = '';
  CAPTION_PRESETS.forEach((preset) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `preset-card${state.settings.presetId === preset.id ? ' active' : ''}`;
    card.innerHTML = `
      <span class="preset-preview" style="color:${preset.previewColor}; font-family:${preset.fontFamily};">
        ${preset.previewText}
      </span>
      <span class="preset-name">${preset.name}</span>
    `;
    card.addEventListener('click', () => applyPreset(preset));
    presetGrid.appendChild(card);
  });
}

function applyPreset(preset) {
  state.settings = {
    ...state.settings,
    presetId: preset.id,
    fontFamily: preset.fontFamily,
    fontSize: preset.fontSize,
    primaryColor: preset.primaryColor,
    highlightColor: preset.highlightColor,
    strokeColor: preset.strokeColor,
    uppercase: preset.uppercase,
    bounce: preset.bounce,
    shadow: preset.shadow,
    wordsPerLine: preset.wordsPerLine
  };

  fontFamilySelect.value = preset.fontFamily;
  fontSizeSlider.value = preset.fontSize;
  fontSizeVal.textContent = `${preset.fontSize} px`;
  wordsPerLineSlider.value = preset.wordsPerLine;
  wordsPerLineVal.textContent = `${preset.wordsPerLine} words`;
  primaryColorInput.value = preset.primaryColor;
  highlightColorInput.value = preset.highlightColor;
  strokeColorInput.value = preset.strokeColor;
  uppercaseToggle.checked = preset.uppercase;
  bounceToggle.checked = preset.bounce;
  shadowToggle.checked = preset.shadow;

  renderPresets();
}

renderPresets();

fontFamilySelect.addEventListener('change', (e) => {
  state.settings.fontFamily = e.target.value;
});
fontSizeSlider.addEventListener('input', (e) => {
  state.settings.fontSize = Number(e.target.value);
  fontSizeVal.textContent = `${e.target.value} px`;
});
posYSlider.addEventListener('input', (e) => {
  state.settings.posY = Number(e.target.value);
  posYVal.textContent = `${e.target.value}%`;
});
wordsPerLineSlider.addEventListener('input', (e) => {
  state.settings.wordsPerLine = Number(e.target.value);
  wordsPerLineVal.textContent = `${e.target.value} words`;
});
primaryColorInput.addEventListener('input', (e) => {
  state.settings.primaryColor = e.target.value;
});
highlightColorInput.addEventListener('input', (e) => {
  state.settings.highlightColor = e.target.value;
});
strokeColorInput.addEventListener('input', (e) => {
  state.settings.strokeColor = e.target.value;
});
uppercaseToggle.addEventListener('change', (e) => {
  state.settings.uppercase = e.target.checked;
});
bounceToggle.addEventListener('change', (e) => {
  state.settings.bounce = e.target.checked;
});
shadowToggle.addEventListener('change', (e) => {
  state.settings.shadow = e.target.checked;
});

/* ---------------- MP4 Export ---------------- */
btnExport.addEventListener('click', async () => {
  exportModal.classList.remove('hidden');
  exportProgressFill.style.width = '0%';
  exportPercentText.textContent = '0%';
  exportStatusText.textContent = 'Initializing browser MP4 renderer...';

  const abortController = new AbortController();
  state.exportAbortController = abortController;

  try {
    const mp4Blob = await exportCaptionedMP4({
      videoElement: sourceVideo,
      sourceFile: state.videoFile,
      words: state.words,
      settings: state.settings,
      signal: abortController.signal,
      onProgress: (msg, pct) => {
        exportStatusText.textContent = msg;
        exportProgressFill.style.width = `${pct}%`;
        exportPercentText.textContent = `${pct}%`;
      }
    });

    const downloadUrl = URL.createObjectURL(mp4Blob);
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = `captioncraft-export-${Date.now()}.mp4`;
    a.click();
  } catch (err) {
    if (err.message !== 'Export cancelled.') {
      alert(`Export failed: ${err.message}`);
    }
  } finally {
    exportModal.classList.add('hidden');
    state.exportAbortController = null;
  }
});

btnCancelExport.addEventListener('click', () => {
  state.exportAbortController?.abort();
});
