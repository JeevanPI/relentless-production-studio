/** Recordings stay in this tab's memory for playback. They're never uploaded or saved. */
const urls = new Map<string, { url: string; video: boolean }>();

export function keepRecording(id: string, blob: Blob) {
  const old = urls.get(id);
  if (old) URL.revokeObjectURL(old.url);
  urls.set(id, { url: URL.createObjectURL(blob), video: blob.type.startsWith("video/") });
}

export const recordingFor = (id: string) => urls.get(id);
