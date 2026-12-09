import '@testing-library/jest-dom/vitest';

// Node 22+ má vlastní (bez --localstorage-file nefunkční) globální localStorage, který může
// zastínit implementaci z jsdom. Pro testy proto zajistíme funkční úložiště v paměti.
function funguje(): boolean {
  try {
    return typeof globalThis.localStorage?.getItem === 'function';
  } catch {
    return false;
  }
}

if (!funguje()) {
  const data = new Map<string, string>();
  const uloziste: Storage = {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, String(v)),
  };
  Object.defineProperty(globalThis, 'localStorage', { value: uloziste, configurable: true });
}
