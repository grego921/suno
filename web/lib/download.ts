import { getAudio } from "./audioStore";

function saveBlob(blob: Blob, filename: string) {
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
}

/**
 * Downloads a song. Uses the copy saved in the browser when there is one;
 * otherwise fetches it from Colab as a blob (the HTML `download` attribute is
 * ignored for cross-origin URLs). Falls back to opening the URL in a new tab.
 */
export async function downloadFile(url: string, filename: string, id?: string): Promise<void> {
  if (id) {
    const saved = await getAudio(id);
    if (saved) return saveBlob(saved, filename);
  }
  try {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    saveBlob(await resp.blob(), filename);
  } catch {
    window.open(url, "_blank", "noopener");
  }
}
