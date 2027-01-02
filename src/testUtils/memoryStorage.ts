const store = new Map<string, string>()

/** In-memory AsyncStorage for tests. */
export const memoryStorage = {
  getItem: async (key: string) => store.get(key) ?? null,
  setItem: async (key: string, value: string) => void store.set(key, value),
  removeItem: async (key: string) => void store.delete(key),
  clear: async () => store.clear(),
}
