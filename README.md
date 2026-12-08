# CaptionCraft AI — 100% Free Browser-Based Kinetic Video Caption Studio

A zero-cost, client-side alternative to FrameCoral / CapCut auto-captions. Everything runs directly inside the visitor's browser—meaning **$0 server costs, $0 API keys, and unlimited usage**.

## Project Structure

```text
captioncraft-free-studio/
├── index.html          # Main studio interface
├── netlify.toml        # Zero-config Netlify deployment settings
├── README.md           # Setup & deployment guide
├── css/
│   └── style.css       # Dark creator studio styling
└── js/
    ├── app.js          # UI state, playback loop & word timeline editor
    ├── presets.js      # 6 kinetic caption presets & phrase grouping logic
    ├── renderer.js     # HTML5 Canvas animated typography engine
    ├── transcriber.js  # Free in-browser Whisper AI (@huggingface/transformers)
    └── exporter.js     # Hardware-accelerated WebCodecs + mp4-muxer exporter
```

## Deploy Free on GitHub + Netlify (2 Minutes)

1. Create a new repository on **GitHub** (e.g., `captioncraft-ai`).
2. Upload all files and folders (`index.html`, `netlify.toml`, `README.md`, `css/`, `js/`) to the repository root.
3. Log into **Netlify** → click **Add new site** → **Import an existing project** → choose **GitHub** and select your repository.
4. Leave **Build command** blank and **Publish directory** set to `.` (already configured in `netlify.toml`), then click **Deploy site**.
