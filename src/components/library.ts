// Finished videos and music, kept on this device. IndexedDB, because localStorage holds about
// 5 MB in all and one video is several times that.

export type SavedVideo = {
  /** The order's slug and the format. */
  id: string;
  signature: string;
  title: string;
  path: string;
  /** The format's label, such as "Story". */
  size: string;
  fileName: string;
  savedAt: number;
  file: Blob;
};
type SavedMusic = { id: string; savedAt: number; wav: ArrayBuffer };

const MAX_VIDEOS = 12;
const MAX_BYTES = 600e6;
const MAX_MUSIC = 6;

let opening: Promise<IDBDatabase> | undefined;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('github-unwrapped', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('videos', { keyPath: 'id' });
      request.result.createObjectStore('music', { keyPath: 'id' });
    };
    request.onsuccess = () => {
      // Another tab may need to upgrade it.
      request.result.onversionchange = () => {
        request.result.close();
        opening = undefined;
      };
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
  }).catch((error: unknown) => {
    opening = undefined;
    throw error;
  });
  return opening;
}

async function run<T>(store: 'videos' | 'music', mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await open();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(store, mode);
    const request = work(transaction.objectStore(store));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = transaction.onabort = () => reject(transaction.error);
  });
}

/** Newest first. Empty where the browser keeps nothing, as in some private windows. */
export async function savedVideos(): Promise<SavedVideo[]> {
  const videos = await run<SavedVideo[]>('videos', 'readonly', (store) => store.getAll()).catch(() => []);
  return videos.sort((a, b) => b.savedAt - a.savedAt);
}

export const savedVideo = (id: string): Promise<SavedVideo | undefined> => run('videos', 'readonly', (store) => store.get(id)).catch(() => undefined);

export const forgetVideo = (id: string): Promise<unknown> => run('videos', 'readwrite', (store) => store.delete(id)).catch(() => undefined);

/** Whether it was kept. The oldest videos make room for it. */
export async function saveVideo(video: SavedVideo): Promise<boolean> {
  const others = (await savedVideos()).filter(({ id }) => id !== video.id);
  let bytes = video.file.size;
  for (const [i, { id, file }] of others.entries()) {
    bytes += file.size;
    if (i + 1 >= MAX_VIDEOS || bytes > MAX_BYTES) await forgetVideo(id);
  }
  const put = () => run('videos', 'readwrite', (store) => store.put(video)).then(() => true);
  try {
    return await put();
  } catch {
    // Most likely out of space: once more with only the newest of the others left.
    await Promise.all(others.slice(1).map(({ id }) => forgetVideo(id)));
    return put().catch(() => false);
  }
}

export const savedMusic = (id: string): Promise<ArrayBuffer | undefined> =>
  run<SavedMusic | undefined>('music', 'readonly', (store) => store.get(id)).then((music) => music?.wav, () => undefined);

export async function saveMusic(id: string, wav: ArrayBuffer): Promise<void> {
  try {
    await run('music', 'readwrite', (store) => store.put({ id, savedAt: Date.now(), wav } satisfies SavedMusic));
    const all = await run<SavedMusic[]>('music', 'readonly', (store) => store.getAll());
    const old = all.sort((a, b) => b.savedAt - a.savedAt).slice(MAX_MUSIC);
    for (const music of old) await run('music', 'readwrite', (store) => store.delete(music.id));
  } catch {
    // It can always be composed again.
  }
}
