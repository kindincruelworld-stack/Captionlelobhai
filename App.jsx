import React, { useEffect, useRef, useState } from "react";
import {
  Upload, Sparkles, Captions, Download, Play, Pause, Type,
  WandSparkles, Film, Settings2, Languages, LoaderCircle,
  CheckCircle2, AlertCircle, Trash2, Plus, Volume2
} from "lucide-react";
import { pipeline, env } from "@huggingface/transformers";

env.allowLocalModels = false;

const PRESETS = [
  { id: "bold", name: "Creator Bold", desc: "Bold white with yellow keyword", color: "#ffe45e", bg: "rgba(0,0,0,.72)" },
  { id: "clean", name: "Clean", desc: "Minimal white subtitles", color: "#ffffff", bg: "rgba(0,0,0,.55)" },
  { id: "neon", name: "Neon Pop", desc: "Bright cyan highlight", color: "#62f4ff", bg: "rgba(8,12,24,.82)" },
  { id: "pink", name: "Pop Pink", desc: "Playful pink highlight", color: "#ff78c8", bg: "rgba(0,0,0,.72)" }
];

export default function App() {
  const [file, setFile] = useState(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [caption, setCaption] = useState("Your captions will appear here.");
  const [preset, setPreset] = useState("bold");
  const [fontSize, setFontSize] = useState(34);
  const [position, setPosition] = useState("bottom");
  const [status, setStatus] = useState("Upload a video to get started.");
  const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const rafRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);

  const selected = PRESETS.find(p => p.id === preset) || PRESETS[0];

  useEffect(() => () => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    cancelAnimationFrame(rafRef.current);
  }, [videoUrl]);

  function onFile(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith("video/")) {
      setStatus("Please choose a video file.");
      return;
    }
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setFile(f);
    setVideoUrl(URL.createObjectURL(f));
    setStatus("Video ready. Add your captions or try AI transcription.");
    setProgress(0);
  }

  async function transcribe() {
    if (!file || !videoRef.current) {
      setStatus("Upload a video first.");
      return;
    }
    setBusy(true);
    setStatus("Preparing browser AI model. First download can take a while…");
    try {
      const asr = await pipeline(
        "automatic-speech-recognition",
        "onnx-community/whisper-tiny",
        { device: "wasm" }
      );
      setStatus("Extracting audio from your video…");
      const audioCtx = new AudioContext({ sampleRate: 16000 });
      const arrayBuffer = await file.arrayBuffer();
      const decoded = await audioCtx.decodeAudioData(arrayBuffer.slice(0));
      const mono = new Float32Array(decoded.length);
      for (let c = 0; c < decoded.numberOfChannels; c++) {
        const channel = decoded.getChannelData(c);
        for (let i = 0; i < channel.length; i++) mono[i] += channel[i] / decoded.numberOfChannels;
      }
      await audioCtx.close();
      setStatus("Transcribing locally in your browser…");
      const result = await asr(mono, {
        chunk_length_s: 20,
        stride_length_s: 4,
        return_timestamps: true
      });
      const text = (result?.text || "").trim();
      if (!text) throw new Error("No speech was detected. You can type captions manually.");
      setCaption(text);
      setStatus("Transcription finished. Please review the text for errors.");
    } catch (err) {
      console.error(err);
      setStatus(`AI transcription couldn't complete: ${err.message || "Try a shorter video or type captions manually."}`);
    } finally {
      setBusy(false);
    }
  }

  function drawFrame() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    if (video.videoWidth && video.videoHeight) {
      const scale = Math.max(w / video.videoWidth, h / video.videoHeight);
      const sw = w / scale, sh = h / scale;
      ctx.drawImage(video, (video.videoWidth - sw) / 2, (video.videoHeight - sh) / 2, sw, sh, 0, 0, w, h);
    } else {
      ctx.fillStyle = "#151923"; ctx.fillRect(0, 0, w, h);
    }
    const lines = wrapText(ctx, caption.trim(), w * 0.84, fontSize);
    const lineHeight = fontSize * 1.2;
    const blockH = lines.length * lineHeight;
    const y = position === "top" ? h * 0.18 : position === "center" ? (h - blockH) / 2 : h * 0.82 - blockH;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.font = `900 ${fontSize}px Arial, sans-serif`;
    lines.forEach((line, i) => {
      const yy = y + i * lineHeight;
      const metrics = ctx.measureText(line);
      const padX = 18, padY = 10;
      const boxW = metrics.width + padX * 2;
      ctx.fillStyle = selected.bg;
      roundRect(ctx, (w - boxW) / 2, yy - padY, boxW, lineHeight + padY * 2, 12);
      ctx.fill();
      ctx.lineWidth = Math.max(2, fontSize / 14);
      ctx.strokeStyle = "rgba(0,0,0,.85)";
      ctx.strokeText(line, w / 2, yy);
      ctx.fillStyle = selected.color;
      ctx.fillText(line, w / 2, yy);
    });
  }

  function wrapText(ctx, text, maxWidth, size) {
    ctx.font = `900 ${size}px Arial, sans-serif`;
    const words = text.split(/\s+/).filter(Boolean);
    const lines = [];
    let line = "";
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line); line = word;
      } else line = test;
    }
    if (line) lines.push(line);
    return lines.length ? lines : [""];
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    const paint = () => { drawFrame(); rafRef.current = requestAnimationFrame(paint); };
    const start = () => { cancelAnimationFrame(rafRef.current); paint(); };
    const stop = () => cancelAnimationFrame(rafRef.current);
    video.addEventListener("play", start);
    video.addEventListener("pause", () => { stop(); drawFrame(); });
    video.addEventListener("seeked", drawFrame);
    video.addEventListener("loadeddata", drawFrame);
    drawFrame();
    return () => {
      video.removeEventListener("play", start);
      video.removeEventListener("seeked", drawFrame);
      video.removeEventListener("loadeddata", drawFrame);
      stop();
    };
  }, [videoUrl, caption, preset, fontSize, position]);

  function togglePlay() {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) v.play(); else v.pause();
    setPlaying(!v.paused);
  }

  async function exportVideo() {
    const video = videoRef.current, canvas = canvasRef.current;
    if (!video || !file) { setStatus("Upload a video before exporting."); return; }
    if (!canvas.captureStream || !window.MediaRecorder) {
      setStatus("This browser does not support canvas video recording. Try Chrome or Edge.");
      return;
    }
    setBusy(true); setStatus("Preparing export…"); setProgress(0);
    try {
      video.pause();
      video.currentTime = 0;
      await new Promise(resolve => {
        if (video.readyState >= 2) resolve();
        else video.addEventListener("loadeddata", resolve, { once: true });
      });
      drawFrame();
      const canvasStream = canvas.captureStream(30);
      const stream = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...((video.captureStream?.() || video.mozCaptureStream?.())?.getAudioTracks() || [])
      ]);
      const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
        ? "video/webm;codecs=vp9,opus" : "video/webm";
      const recorder = new MediaRecorder(stream, { mimeType: mime });
      chunksRef.current = [];
      recorder.ondataavailable = e => { if (e.data.size) chunksRef.current.push(e.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "video/webm" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = `${(file.name || "video").replace(/\.[^.]+$/, "")}-captioned.webm`;
        a.click(); URL.revokeObjectURL(url);
        stream.getTracks().forEach(t => t.stop());
        setBusy(false); setStatus("Export complete. Your WebM video has been downloaded."); setProgress(100);
      };
      recorderRef.current = recorder;
      recorder.start(250);
      await video.play();
      const tick = () => {
        setProgress(Math.min(99, Math.round((video.currentTime / (video.duration || 1)) * 100)));
        if (video.ended) {
          if (recorder.state !== "inactive") recorder.stop();
          video.pause();
        } else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    } catch (err) {
      setBusy(false);
      setStatus(`Export failed: ${err.message || "Please try Chrome or Edge."}`);
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#"><span className="brand-mark"><Captions size={22}/></span><span>caption<span className="brand-accent">studio</span><small>FREE AI VIDEO CAPTIONS</small></span></a>
        <div className="top-actions"><span className="local-pill"><span/> Runs in your browser</span><a className="github-link" href="https://github.com/" target="_blank" rel="noreferrer">GitHub</a></div>
      </header>

      <main>
        <section className="hero">
          <div className="eyebrow"><Sparkles size={14}/> YOUR CREATIVE CAPTION WORKSPACE</div>
          <h1>Make every word <span>stand out.</span></h1>
          <p>Generate, style and burn captions into your videos. No subscription. No upload to a processing server.</p>
        </section>

        <div className="workspace">
          <aside className="panel left-panel">
            <div className="panel-heading"><span><Upload size={17}/> Media</span><span className="step">01</span></div>
            <label className="upload-zone">
              <input type="file" accept="video/*" onChange={onFile}/>
              <span className="upload-icon"><Upload size={23}/></span>
              <strong>{file ? "Replace video" : "Upload your video"}</strong>
              <small>MP4, MOV or WebM · local file</small>
            </label>
            {file && <div className="file-row"><Film size={16}/><span title={file.name}>{file.name}</span><button onClick={() => {setFile(null);setVideoUrl("");setStatus("Upload a video to get started.");}} aria-label="Remove video"><Trash2 size={15}/></button></div>}
            <div className="section-rule"/>
            <div className="panel-heading"><span><WandSparkles size={17}/> AI captions</span><span className="step">02</span></div>
            <div className="info-note"><Languages size={16}/><span>Multilingual speech recognition. Hindi, English and Hinglish may work; accuracy depends on audio quality.</span></div>
            <button className="primary-btn full" onClick={transcribe} disabled={!file || busy}>
              {busy ? <LoaderCircle className="spin" size={17}/> : <Sparkles size={17}/>} Generate with AI
            </button>
            <div className="section-rule"/>
            <div className="panel-heading"><span><Type size={17}/> Caption text</span><span className="step">03</span></div>
            <textarea className="caption-input" value={caption} onChange={e => setCaption(e.target.value)} placeholder="Type or generate your captions…"/>
            <div className="char-count">{caption.length} characters</div>
          </aside>

          <section className="preview-column">
            <div className="preview-head"><span><Film size={16}/> LIVE PREVIEW</span><span className="preview-tag">9:16 CANVAS</span></div>
            <div className="preview-stage">
              <div className="video-frame">
                <video ref={videoRef} src={videoUrl || undefined} playsInline muted={false} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} hidden={!videoUrl}/>
                <canvas ref={canvasRef} width="540" height="960"/>
                {!videoUrl && <div className="empty-preview"><div className="empty-icon"><Film size={30}/></div><strong>Your video preview</strong><span>Upload a video to see your captions in action</span></div>}
              </div>
              {videoUrl && <div className="preview-controls"><button onClick={togglePlay} className="play-btn">{playing ? <Pause size={16}/> : <Play size={16}/>}</button><span>{playing ? "Playing preview" : "Preview paused"}</span><Volume2 size={16}/></div>}
            </div>
            <div className="status-bar">{busy ? <LoaderCircle className="spin" size={15}/> : status.startsWith("Export complete") ? <CheckCircle2 size={15}/> : <AlertCircle size={15}/>}<span>{status}</span></div>
            {busy && <div className="progress-track"><div style={{width: `${Math.max(progress, 4)}%`}}/></div>}
          </section>

          <aside className="panel right-panel">
            <div className="panel-heading"><span><WandSparkles size={17}/> Style library</span><span className="step">04</span></div>
            <p className="muted-copy">Choose a look for your captions.</p>
            <div className="preset-list">
              {PRESETS.map(p => <button key={p.id} className={`preset-card ${preset === p.id ? "active" : ""}`} onClick={() => setPreset(p.id)}>
                <span className={`preset-sample ${p.id}`}><b>YOUR WORDS</b></span><span className="preset-meta"><strong>{p.name}</strong><small>{p.desc}</small></span>{preset === p.id && <CheckCircle2 size={17}/>}
              </button>)}
            </div>
            <div className="section-rule"/>
            <div className="panel-heading"><span><Settings2 size={17}/> Customize</span></div>
            <label className="setting-label">Font size <b>{fontSize}px</b></label>
            <input className="range" type="range" min="20" max="54" value={fontSize} onChange={e => setFontSize(Number(e.target.value))}/>
            <label className="setting-label">Caption position</label>
            <div className="segmented">
              {["top","center","bottom"].map(v => <button key={v} className={position === v ? "selected" : ""} onClick={() => setPosition(v)}>{v[0].toUpperCase()+v.slice(1)}</button>)}
            </div>
            <div className="section-rule"/>
            <div className="export-heading"><div><strong>Ready to export?</strong><small>Captions burned into your video</small></div><Download size={19}/></div>
            <button className="export-btn" onClick={exportVideo} disabled={!file || busy}><Download size={17}/> Export video</button>
            <small className="export-note">Exports WebM in real time. Keep this tab open until it finishes.</small>
          </aside>
        </div>
        <footer><span>CAPTION STUDIO</span><span>Made for creators · Free browser-based starter</span></footer>
      </main>
    </div>
  );
}