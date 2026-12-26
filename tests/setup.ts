/** jsdom has no layout, so give CodeMirror just enough to measure against. */
const rect = { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, toJSON: () => ({}) };
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => rect as DOMRect;

/** Node 25 puts its own, file-backed localStorage in the way of jsdom's. Use a plain one. */
const box = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => box.set(k, String(v)),
    removeItem: (k: string) => box.delete(k), clear: () => box.clear(),
  },
});
