/**
 * Trigger a browser download of a text file.
 * @param {string} filename
 * @param {string} text
 * @param {string} mimeType
 */
export function downloadTextFile(filename, text, mimeType = 'application/json') {
  if (typeof document === 'undefined') return false;
  const blob = new Blob([text], { type: `${mimeType};charset=utf-8` });
  const canUseObjectUrl = typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function';
  const href = canUseObjectUrl ? URL.createObjectURL(blob) : `data:${mimeType};charset=utf-8,${encodeURIComponent(text)}`;
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  if (canUseObjectUrl) {
    setTimeout(() => {
      try {
        URL.revokeObjectURL(href);
      } catch {
        // Ignore revoke failures.
      }
    }, 1000);
  }
  return true;
}

/**
 * Build a safe filename stamp such as 2026-12-19_1420.
 */
export function fileTimestamp(date = new Date()) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(date.getHours())}${pad(
    date.getMinutes(),
  )}`;
}
