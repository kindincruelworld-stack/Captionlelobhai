import { renderCaptionFrame } from './renderer.js';

function seekVideoFrame(video, timeSec) {
  return new Promise((resolve) => {
    if (Math.abs(video.currentTime - timeSec) < 0.001) {
      resolve();
      return;
    }
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      video.removeEventListener('seeked', done);
      resolve();
    };
    video.addEventListener('seeked', done);
    video.currentTime = timeSec;
    setTimeout(done, 180);
  });
}

/**
 * Exports a hardware-encoded MP4 with burned-in kinetic captions + original audio
 * using WebCodecs and mp4-muxer (100% client-side, zero server required).
 */
export async function exportCaptionedMP4({
  videoElement,
  sourceFile,
  words,
  settings,
  onProgress,
  signal
}) {
  if (typeof VideoEncoder === 'undefined') {
    throw new Error(
      'Your browser does not support WebCodecs MP4 encoding. Please use Chrome, Edge, or Brave on desktop.'
    );
  }

  const { Muxer, ArrayBufferTarget } = await import(
    'https://cdn.jsdelivr.net/npm/mp4-muxer@5.2.2/build/mp4-muxer.mjs'
  );

  // H.264 requires even width & height
  const rawW = videoElement.videoWidth || 1080;
  const rawH = videoElement.videoHeight || 1920;
  const width = Math.floor(rawW / 2) * 2;
  const height = Math.floor(rawH / 2) * 2;
  const fps = 30;
  const duration = videoElement.duration || 5;
  const totalFrames = Math.max(1, Math.ceil(duration * fps));

  // Decode audio track if available
  let audioBuffer = null;
  if (sourceFile && typeof AudioEncoder !== 'undefined') {
    try {
      const ab = await sourceFile.arrayBuffer();
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)({
        sampleRate: 48000
      });
      audioBuffer = await audioCtx.decodeAudioData(ab);
      await audioCtx.close();
    } catch {
      audioBuffer = null;
    }
  }

  const muxerOptions = {
    target: new ArrayBufferTarget(),
    video: {
      codec: 'avc',
      width,
      height
    },
    fastStart: 'in-memory'
  };

  if (audioBuffer) {
    muxerOptions.audio = {
      codec: 'aac',
      numberOfChannels: Math.min(2, audioBuffer.numberOfChannels),
      sampleRate: audioBuffer.sampleRate
    };
  }

  const muxer = new Muxer(muxerOptions);

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (err) => console.error('VideoEncoder error:', err)
  });

  videoEncoder.configure({
    codec: 'avc1.42001E',
    width,
    height,
    bitrate: width * height >= 1920 * 1080 ? 8_000_000 : 4_500_000,
    framerate: fps
  });

  // Encode audio track first if present
  if (audioBuffer) {
    const channels = Math.min(2, audioBuffer.numberOfChannels);
    const sampleRate = audioBuffer.sampleRate;
    const audioEncoder = new AudioEncoder({
      output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
      error: (err) => console.error('AudioEncoder error:', err)
    });

    audioEncoder.configure({
      codec: 'mp4a.40.2',
      numberOfChannels: channels,
      sampleRate,
      bitrate: 128_000
    });

    const chunkSize = 1024;
    const totalSamples = audioBuffer.length;
    for (let offset = 0; offset < totalSamples; offset += chunkSize) {
      const frames = Math.min(chunkSize, totalSamples - offset);
      const planar = new Float32Array(frames * channels);
      for (let ch = 0; ch < channels; ch++) {
        const chData = audioBuffer.getChannelData(ch);
        planar.set(chData.subarray(offset, offset + frames), ch * frames);
      }

      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate,
        numberOfFrames: frames,
        numberOfChannels: channels,
        timestamp: Math.round((offset / sampleRate) * 1_000_000),
        data: planar
      });
      audioEncoder.encode(audioData);
      audioData.close();
    }
    await audioEncoder.flush();
    audioEncoder.close();
  }

  // Offscreen canvas for frame composition
  const offscreen = document.createElement('canvas');
  offscreen.width = width;
  offscreen.height = height;
  const ctx = offscreen.getContext('2d');

  videoElement.pause();
  const prevMuted = videoElement.muted;
  videoElement.muted = true;

  for (let i = 0; i < totalFrames; i++) {
    if (signal?.aborted) {
      videoElement.muted = prevMuted;
      throw new Error('Export cancelled.');
    }

    const t = Math.min(i / fps, Math.max(0, duration - 0.005));
    await seekVideoFrame(videoElement, t);

    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(videoElement, 0, 0, width, height);
    renderCaptionFrame(ctx, width, height, t, words, settings);

    const frame = new VideoFrame(offscreen, {
      timestamp: Math.round((i / fps) * 1_000_000),
      duration: Math.round((1 / fps) * 1_000_000)
    });

    videoEncoder.encode(frame, { keyFrame: i % fps === 0 });
    frame.close();

    if (videoEncoder.encodeQueueSize > 8) {
      await videoEncoder.flush();
    }

    if (i % 3 === 0 || i === totalFrames - 1) {
      const pct = Math.round(((i + 1) / totalFrames) * 100);
      onProgress?.(`Encoding frame ${i + 1} of ${totalFrames}...`, pct);
    }
  }

  await videoEncoder.flush();
  videoEncoder.close();
  muxer.finalize();

  videoElement.muted = prevMuted;
  videoElement.currentTime = 0;

  return new Blob([muxer.target.buffer], { type: 'video/mp4' });
}
