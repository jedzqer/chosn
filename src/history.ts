import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import type { DecisionDraft, Photo, Result } from './types';

type SavedPhoto = Pick<Photo, 'id' | 'mimeType'>;
type Manifest = {
  createdAt: number;
  draft: DecisionDraft;
  results: Result[];
  photos: SavedPhoto[];
};

export type HistoryEntry = Omit<Manifest, 'photos'> & {
  id: string;
  photos: Omit<Photo, 'base64'>[];
};

const history = new Directory(Paths.document, 'decision-history');
const draftCache = new Directory(Paths.cache, 'decision-draft-photos');
const entryId = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
let cacheInitialized = false;
let queued: Promise<unknown> = Promise.resolve();

function inOrder<T>(operation: () => T | Promise<T>): Promise<T> {
  const next = queued.then(operation);
  queued = next.catch(() => undefined);
  return next;
}

function remove(directory: Directory) {
  if (directory.exists) directory.delete();
}

function photoFile(directory: Directory, index: number, mimeType: string) {
  return new File(directory, `photo-${index}.${mimeType === 'image/png' ? 'png' : 'jpg'}`);
}

async function readEntry(directory: Directory): Promise<HistoryEntry | null> {
  const file = new File(directory, 'decision.json');
  if (!file.exists) return null;
  const manifest = JSON.parse(await file.text()) as Manifest;
  return {
    ...manifest,
    id: directory.name,
    photos: manifest.photos.map((photo, index) => ({
      ...photo,
      uri: photoFile(directory, index, photo.mimeType).uri,
    })),
  };
}

export function saveDecision(draft: DecisionDraft, photos: Photo[], results: Result[]) {
  const createdAt = Date.now();
  return inOrder(async () => {
    history.create({ idempotent: true, intermediates: true });
    const staging = new Directory(history, 'pending');
    // A previous session may have closed before publishing its record.
    remove(staging);
    staging.create();
    try {
      const manifest: Manifest = {
        createdAt,
        draft,
        results,
        photos: photos.map(({ id, mimeType }) => ({ id, mimeType })),
      };
      for (const [index, photo] of photos.entries()) {
        const file = photoFile(staging, index, photo.mimeType);
        file.create();
        await file.write(photo.base64, { encoding: 'base64' });
      }
      const file = new File(staging, 'decision.json');
      file.create();
      await file.write(JSON.stringify(manifest));
      await staging.move(new Directory(history, randomUUID()));
    } catch (error) {
      remove(staging);
      throw error;
    }
  });
}

export function listDecisions() {
  return inOrder(async () => {
    if (!history.exists) return [];
    const folders = history.list().filter(
      (item): item is Directory => item instanceof Directory && entryId.test(item.name),
    );
    const entries = await Promise.all(folders.map(readEntry));
    return entries.filter((entry) => entry !== null).sort((a, b) => b.createdAt - a.createdAt);
  });
}

export function loadDecision(id: string) {
  return inOrder(() => entryId.test(id) ? readEntry(new Directory(history, id)) : null);
}

export function deleteDecision(id: string) {
  return inOrder(() => {
    if (entryId.test(id)) remove(new Directory(history, id));
  });
}

export function clearDecisions() {
  return inOrder(() => remove(history));
}

export function restoreDecision(id: string) {
  return inOrder(async () => {
    const entry = entryId.test(id) ? await readEntry(new Directory(history, id)) : null;
    if (!entry) return null;

    if (!cacheInitialized) {
      remove(draftCache);
      cacheInitialized = true;
    }
    const previews = new Directory(draftCache, randomUUID());
    const photos: Photo[] = [];
    try {
      if (entry.photos.length) previews.create({ intermediates: true });
      // Keep the editor's attachments alive even if the original record is deleted.
      for (const [index, photo] of entry.photos.entries()) {
        const file = photoFile(previews, index, photo.mimeType);
        await new File(photo.uri).copy(file);
        photos.push({ ...photo, uri: file.uri, base64: await file.base64() });
      }
    } catch (error) {
      remove(previews);
      throw error;
    }
    return {
      draft: entry.draft,
      results: entry.results,
      photos,
      releasePhotos: () => remove(previews),
    };
  });
}
