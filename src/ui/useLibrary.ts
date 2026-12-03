/// <reference lib="esnext" />
import { useCallback, useEffect, useRef, useState } from 'react';
import { idbStore, storageInfo, type StorageInfo } from '../app/db';
import { dropLegacy, readLegacy } from '../app/legacy';
import { byteSize, docId, memoryStore, openedMeta, setCurrentId, sortLibrary, type DocMeta, type LibraryStore } from '../app/library';

const storage = (): Storage | undefined => { try { return globalThis.localStorage; } catch { return undefined; } };

// The library store and its list for the UI: IndexedDB when the browser allows it (lasting), memory otherwise. On the
// first run the PR 1 document of localStorage moves in and opens as before
export function useLibrary() {
  const storeRef = useRef<LibraryStore | null>(null);
  const [store, setStore] = useState<LibraryStore | null>(null);
  const [list, setList] = useState<DocMeta[]>([]);
  const [info, setInfo] = useState<StorageInfo | null>(null);
  const [lasting, setLasting] = useState(true);
  const [ready, setReady] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [replaced, setReplaced] = useState(false);

  const refresh = useCallback(async () => {
    const s = storeRef.current;
    if (!s) return;
    try { setList(sortLibrary(await s.list())); } catch { /* the list stays as it was */ }
    setInfo(await storageInfo());
  }, []);

  useEffect(() => {
    let live = true;
    void (async () => {
      const idb = await idbStore({ blocked: () => { if (live) setBlocked(true); }, replaced: () => { if (live) setReplaced(true); } });
      if (live) setBlocked(false);
      const s = idb ?? memoryStore();
      const legacy = readLegacy(storage());
      if (legacy) {
        const id = docId(legacy.doc);
        const meta = { ...openedMeta(undefined, legacy.doc, id, byteSize(legacy.doc), Date.now()), pos: legacy.pos };
        try {
          await s.put(meta, legacy.doc);
          setCurrentId(storage(), id);
          if (idb) dropLegacy(storage()); // in memory only: the old keys stay until a browser that keeps them
        } catch { /* the old keys stay for the next visit */ }
      } else if (idb) dropLegacy(storage());
      if (!live) return;
      storeRef.current = s;
      setStore(s);
      setLasting(!!idb);
      await refresh();
      if (live) setReady(true);
    })();
    return () => { live = false; };
  }, [refresh]);

  return { store, list, info, lasting, ready, refresh, blocked, replaced };
}
