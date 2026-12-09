export function getSafeStorage(doc: Document): Storage | null {
  try {
    return doc.defaultView?.localStorage ?? null;
  } catch {
    return null;
  }
}

export function readJsonStorage<T>(doc: Document, key: string): T | null {
  const storage = getSafeStorage(doc);
  const raw = storage?.getItem(key);
  if (!raw) return null;

  try {
    return JSON.parse(raw) as T;
  } catch {
    storage?.removeItem(key);
    return null;
  }
}

export function writeJsonStorage<T>(doc: Document, key: string, value: T | null): void {
  const storage = getSafeStorage(doc);
  if (!storage) return;

  if (value !== null) {
    storage.setItem(key, JSON.stringify(value));
  } else {
    storage.removeItem(key);
  }
}
