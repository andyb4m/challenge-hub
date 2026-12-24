/**
 * Tiny in-memory Admin Firestore: enough to run routes that use
 * collection/doc/where and transactions end to end, so tests check what
 * ends up stored rather than which mocks were called.
 */
type Data = Record<string, unknown>;

export const store = new Map<string, Data>();

export const FieldValue = {
  increment: (n: number) => ({ __increment: n }),
  arrayRemove: (v: string) => ({ __arrayRemove: v }),
};

function applyField(current: unknown, value: unknown): unknown {
  if (value && typeof value === "object") {
    if ("__increment" in value) return ((current as number) ?? 0) + (value.__increment as number);
    if ("__arrayRemove" in value) {
      return ((current as unknown[]) ?? []).filter((v) => v !== value.__arrayRemove);
    }
  }
  return value;
}

const snapshot = (path: string) => ({
  ref: docRef(path),
  exists: store.has(path),
  data: () => store.get(path),
});

function docRef(path: string) {
  return {
    path,
    get: async () => snapshot(path),
    delete: async () => void store.delete(path),
  };
}
type DocRef = ReturnType<typeof docRef>;

export const fakeDb = {
  collection: (col: string) => ({
    doc: (id: string) => docRef(`${col}/${id}`),
    where: (field: string, _op: "==", value: unknown) => ({
      get: async () => ({
        docs: [...store.entries()]
          .filter(
            ([path, data]) =>
              path.startsWith(`${col}/`) &&
              !path.slice(col.length + 1).includes("/") &&
              data[field] === value
          )
          .map(([path]) => snapshot(path)),
      }),
    }),
  }),
  runTransaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
    const writes: (() => void)[] = [];
    const result = await fn({
      getAll: async (...refs: DocRef[]) => refs.map((r) => snapshot(r.path)),
      get: async (target: { get: () => Promise<unknown> }) => target.get(),
      delete: (ref: DocRef) => writes.push(() => store.delete(ref.path)),
      update: (ref: DocRef, data: Data) =>
        writes.push(() => {
          const doc = store.get(ref.path);
          if (!doc) throw new Error(`no document ${ref.path}`);
          for (const [key, value] of Object.entries(data)) doc[key] = applyField(doc[key], value);
        }),
    });
    writes.forEach((write) => write());
    return result;
  },
};
