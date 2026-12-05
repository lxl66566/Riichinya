/**
 * Backup download and clipboard helpers. Only `exportFileName` is pure; the
 * two DOM calls are what the settings page needs and have no test double.
 */

/** Copies text to the clipboard; false when the browser refuses. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Saves text through a blob URL; the app ships without a backend. */
export function downloadTextFile(fileName: string, text: string): void {
  const url = URL.createObjectURL(
    new Blob([text], { type: 'application/json' }),
  );
  const anchor = document.createElement('a');
  anchor.download = fileName;
  anchor.href = url;
  anchor.click();
  // Revoking in the same task cancels the download in Safari.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 0);
}

/** Download name of a backup file. */
export function exportFileName(now: number = Date.now()): string {
  return `mahjong-calc-${localStamp(new Date(now))}.json`;
}

/** Local `YYYYMMDD-HHmmss` stamp, matching what the user sees on the clock. */
function localStamp(date: Date): string {
  const day = `${String(date.getFullYear())}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}`;
  const time = `${pad2(date.getHours())}${pad2(date.getMinutes())}${pad2(date.getSeconds())}`;
  return `${day}-${time}`;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}
