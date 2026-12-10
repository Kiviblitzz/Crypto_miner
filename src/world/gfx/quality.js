// Nur bekannte schnelle Karten starten höher. Gekürzte Treibernamen bleiben auf Hoch.
export function autoQuality(renderer, saved, software) {
  if (software) return 'low';
  if (saved) return saved;
  const strong = /\bRX\s*(?:[67][89]\d{2}|90[7-9]0)\b|\bRTX\s*(?:30[89]0|[45]0[7-9]0)\b/i;
  return strong.test(renderer) ? 'ultra' : 'high';
}
