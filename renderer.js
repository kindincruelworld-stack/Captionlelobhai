import { groupWordsIntoPhrases } from './presets.js';

function easeOutBack(x) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function drawRoundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

/**
 * Renders animated kinetic captions onto an HTML5 2D canvas context.
 */
export function renderCaptionFrame(ctx, canvasWidth, canvasHeight, currentTime, words, settings) {
  if (!words || words.length === 0) return;

  const phrases = groupWordsIntoPhrases(words, settings.wordsPerLine || 3);
  const activePhrase = phrases.find(
    (p) => currentTime >= p.start - 0.04 && currentTime <= p.end + 0.08
  );

  if (!activePhrase) return;

  // Scale typography relative to a 1080p reference height
  const scaleRef = canvasHeight / 1080;
  const baseFontSize = Math.round((settings.fontSize || 64) * scaleRef);
  const fontFamily = settings.fontFamily || "'Montserrat', sans-serif";
  const centerY = (settings.posY / 100) * canvasHeight;
  const centerX = canvasWidth / 2;

  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  // For typewriter style, only show words spoken up to currentTime
  const visibleWords =
    settings.presetId === 'typewriter'
      ? activePhrase.words.filter((w) => currentTime >= w.start - 0.03)
      : activePhrase.words;

  if (visibleWords.length === 0) {
    ctx.restore();
    return;
  }

  // Measure word widths
  const spaceWidth = baseFontSize * 0.34;
  ctx.font = `900 ${baseFontSize}px ${fontFamily}`;

  const measured = visibleWords.map((wObj) => {
    const label = settings.uppercase ? wObj.word.toUpperCase() : wObj.word;
    const isCurrent =
      currentTime >= wObj.start - 0.03 && currentTime <= wObj.end + 0.04;
    const wordDuration = Math.max(0.08, wObj.end - wObj.start);
    const progress = isCurrent
      ? Math.min(1, Math.max(0, (currentTime - wObj.start) / Math.min(0.18, wordDuration)))
      : 0;
    const bounceScale =
      isCurrent && settings.bounce ? 1 + 0.16 * easeOutBack(progress) : 1;

    const width = ctx.measureText(label).width * bounceScale;
    return {
      ...wObj,
      label,
      isCurrent,
      bounceScale,
      width
    };
  });

  // Wrap lines automatically if phrase exceeds 86% of video width
  const maxLineWidth = canvasWidth * 0.86;
  const lines = [];
  let currentLine = [];
  let currentLineWidth = 0;

  for (const item of measured) {
    const addWidth = currentLine.length === 0 ? item.width : item.width + spaceWidth;
    if (currentLine.length > 0 && currentLineWidth + addWidth > maxLineWidth) {
      lines.push({ items: currentLine, totalWidth: currentLineWidth });
      currentLine = [item];
      currentLineWidth = item.width;
    } else {
      currentLine.push(item);
      currentLineWidth += addWidth;
    }
  }
  if (currentLine.length > 0) {
    lines.push({ items: currentLine, totalWidth: currentLineWidth });
  }

  const lineHeight = baseFontSize * 1.32;
  const totalBlockHeight = lines.length * lineHeight;
  const startY = centerY - totalBlockHeight / 2 + lineHeight / 2;

  // Draw optional full-phrase backdrop for Karaoke Box or Typewriter presets
  if (settings.presetId === 'karaoke-box' || settings.presetId === 'typewriter') {
    const maxW = Math.max(...lines.map((l) => l.totalWidth));
    const padX = baseFontSize * 0.45;
    const padY = baseFontSize * 0.28;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.82)';
    drawRoundedRect(
      ctx,
      centerX - maxW / 2 - padX,
      startY - lineHeight / 2 - padY * 0.4,
      maxW + padX * 2,
      totalBlockHeight + padY * 0.8,
      14 * scaleRef
    );
    ctx.fill();
  }

  // Render each line and each word
  lines.forEach((line, lineIdx) => {
    const y = startY + lineIdx * lineHeight;
    let cursorX = centerX - line.totalWidth / 2;

    line.items.forEach((item) => {
      const wordCenterX = cursorX + item.width / 2;
      const isHighlighted = item.isCurrent || item.highlight;

      ctx.save();
      ctx.translate(wordCenterX, y);
      ctx.scale(item.bounceScale, item.bounceScale);
      ctx.font = `900 ${baseFontSize}px ${fontFamily}`;

      // Preset-specific active pill / box behind the spoken word
      if (isHighlighted && (settings.presetId === 'coral-pill' || settings.presetId === 'karaoke-box')) {
        const rawW = ctx.measureText(item.label).width;
        const padX = baseFontSize * 0.24;
        const padY = baseFontSize * 0.16;
        ctx.fillStyle = settings.highlightColor;
        drawRoundedRect(
          ctx,
          -rawW / 2 - padX,
          -baseFontSize / 2 - padY,
          rawW + padX * 2,
          baseFontSize + padY * 2,
          14 * scaleRef
        );
        ctx.fill();
      }

      // Shadow / Neon Glow
      if (settings.presetId === 'neon-glow' && isHighlighted) {
        ctx.shadowColor = settings.highlightColor;
        ctx.shadowBlur = 26 * scaleRef;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
      } else if (settings.shadow) {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
        ctx.shadowBlur = 10 * scaleRef;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 5 * scaleRef;
      }

      // Stroke outline (skip when text sits inside a bright solid pill)
      const insideBrightPill =
        isHighlighted && (settings.presetId === 'coral-pill' || settings.presetId === 'karaoke-box');

      if (!insideBrightPill && settings.presetId !== 'typewriter') {
        ctx.lineJoin = 'round';
        ctx.miterLimit = 2;
        ctx.lineWidth = Math.max(3, baseFontSize * 0.14);
        ctx.strokeStyle = settings.strokeColor || '#000000';
        ctx.strokeText(item.label, 0, 0);
      }

      // Fill color logic
      if (settings.presetId === 'minimal' && !isHighlighted) {
        ctx.globalAlpha = 0.68;
      }

      if (insideBrightPill) {
        ctx.fillStyle = settings.presetId === 'karaoke-box' ? '#09090B' : '#FFFFFF';
      } else if (isHighlighted) {
        ctx.fillStyle = settings.highlightColor;
      } else {
        ctx.fillStyle = settings.primaryColor;
      }

      ctx.fillText(item.label, 0, 0);
      ctx.restore();

      cursorX += item.width + spaceWidth;
    });
  });

  ctx.restore();
}
