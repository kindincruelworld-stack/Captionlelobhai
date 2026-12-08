# Caption Studio

A browser-first starter project for creating stylish captions on videos.

## Features in this starter
- Upload and preview a local video
- Edit caption text
- Choose from four caption presets
- Preview captions over the video
- Export a caption-burned **WebM** video using browser recording
- Optional in-browser Whisper transcription (experimental; model downloads on first use)

## Requirements
- Node.js 20 LTS or newer recommended
- Chrome or Edge recommended for export and browser AI support
- A reasonably powerful computer and enough free memory for AI transcription

## Run locally
```bash
npm install
npm run dev
```
Open the local URL printed by Vite.

## Deploy to Netlify
1. Upload this project folder to a GitHub repository.
2. In Netlify, choose **Add new site → Import an existing project**.
3. Connect the GitHub repository.
4. Build command: `npm run build`
5. Publish directory: `dist`
6. Deploy.

The included `netlify.toml` already contains these settings.

## Important limitations
- This is a working starter, not a finished commercial-grade clone.
- Browser Whisper downloads a model the first time and may be slow or memory-heavy. It runs on the visitor's device; there is no paid API or server.
- The transcription feature is experimental. The Whisper model may return segments rather than reliable word-level timestamps. Review and edit the text.
- Export currently creates **WebM**, not MP4. WebM is supported by modern browsers and can be converted to MP4 later. Native MP4 encoding is not consistently available in browsers.
- The export records the video preview with captions and original video audio. Keep the tab active during export.
- Netlify hosts the website; it does not provide free server-side video processing.

## Privacy
Video and audio are processed locally in the browser. The AI model is downloaded from Hugging Face on first use. No upload endpoint is included.
