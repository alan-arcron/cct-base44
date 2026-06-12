import { base44 } from '@/api/base44Client';

/**
 * Saves a content snapshot. If it's too large for a direct entity field,
 * uploads it as a file and returns the URL string instead.
 * The caller stores the returned string in content_snapshot.
 */
export async function saveSnapshot(data) {
  const json = JSON.stringify(data);
  // If under 5KB, store inline as JSON string; otherwise upload as file
  if (json.length < 5000) {
    return json;
  }
  // Otherwise upload as a file and store the URL
  const blob = new Blob([json], { type: 'application/json' });
  const file = new File([blob], 'content_snapshot.json', { type: 'application/json' });
  const { file_url } = await base44.integrations.Core.UploadFile({ file });
  return `snapshot_url:${file_url}`;
}

/**
 * Loads a content snapshot. Detects if it's a URL reference or inline JSON.
 * Returns the parsed object, or null on failure.
 */
export async function loadSnapshot(contentSnapshot) {
  if (!contentSnapshot) return null;
  try {
    if (contentSnapshot.startsWith('snapshot_url:')) {
      const url = contentSnapshot.slice('snapshot_url:'.length);
      const resp = await fetch(url);
      const text = await resp.text();
      return JSON.parse(text);
    }
    return JSON.parse(contentSnapshot);
  } catch {
    return null;
  }
}