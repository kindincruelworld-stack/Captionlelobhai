export const CAPTION_PRESETS = [
  {
    id: 'hormozi',
    name: 'Hormozi Pop',
    previewText: 'VIRAL POP',
    previewColor: '#FFE600',
    fontFamily: "'Montserrat', sans-serif",
    fontSize: 68,
    primaryColor: '#FFFFFF',
    highlightColor: '#FFE600',
    strokeColor: '#000000',
    uppercase: true,
    bounce: true,
    shadow: true,
    wordsPerLine: 3
  },
  {
    id: 'coral-pill',
    name: 'Coral Pill',
    previewText: 'CORAL PILL',
    previewColor: '#FF5A36',
    fontFamily: "'Poppins', sans-serif",
    fontSize: 60,
    primaryColor: '#FFFFFF',
    highlightColor: '#FF5A36',
    strokeColor: '#111115',
    uppercase: false,
    bounce: true,
    shadow: true,
    wordsPerLine: 3
  },
  {
    id: 'neon-cyber',
    name: 'Neon Glow',
    previewText: 'NEON GLOW',
    previewColor: '#00F5D4',
    fontFamily: "'Montserrat', sans-serif",
    fontSize: 62,
    primaryColor: '#E2E8F0',
    highlightColor: '#00F5D4',
    strokeColor: '#05050A',
    uppercase: true,
    bounce: true,
    shadow: true,
    wordsPerLine: 3
  },
  {
    id: 'karaoke-box',
    name: 'Karaoke Box',
    previewText: 'KARAOKE',
    previewColor: '#38BDF8',
    fontFamily: "'Anton', sans-serif",
    fontSize: 66,
    primaryColor: '#FFFFFF',
    highlightColor: '#38BDF8',
    strokeColor: '#000000',
    uppercase: true,
    bounce: false,
    shadow: false,
    wordsPerLine: 4
  },
  {
    id: 'minimal',
    name: 'Minimal Clean',
    previewText: 'Clean Focus',
    previewColor: '#FFFFFF',
    fontFamily: "'Inter', sans-serif",
    fontSize: 54,
    primaryColor: '#FFFFFF',
    highlightColor: '#FACC15',
    strokeColor: '#000000',
    uppercase: false,
    bounce: true,
    shadow: true,
    wordsPerLine: 4
  },
  {
    id: 'typewriter',
    name: 'Typewriter Mono',
    previewText: 'TYPE_CODE',
    previewColor: '#4ADE80',
    fontFamily: "'Courier Prime', monospace",
    fontSize: 52,
    primaryColor: '#FFFFFF',
    highlightColor: '#4ADE80',
    strokeColor: '#000000',
    uppercase: false,
    bounce: false,
    shadow: false,
    wordsPerLine: 4
  }
];

/**
 * Groups word-level timestamps into readable phrases of N words,
 * breaking early on sentence-ending punctuation (. ! ?).
 */
export function groupWordsIntoPhrases(words, maxWords = 3) {
  if (!Array.isArray(words) || words.length === 0) return [];

  const phrases = [];
  let current = [];

  for (let i = 0; i < words.length; i++) {
    const item = words[i];
    current.push(item);

    const endsSentence = /[.!?]$/.test(item.word.trim());
    const nextGapLarge =
      i < words.length - 1 && words[i + 1].start - item.end > 0.65;

    if (current.length >= maxWords || endsSentence || nextGapLarge) {
      phrases.push({
        start: current[0].start,
        end: current[current.length - 1].end,
        words: current
      });
      current = [];
    }
  }

  if (current.length > 0) {
    phrases.push({
      start: current[0].start,
      end: current[current.length - 1].end,
      words: current
    });
  }

  return phrases;
}
