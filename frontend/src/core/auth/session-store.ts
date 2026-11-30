interface TokenStorage {
  read(key: string): Promise<string | null>;
  write(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

const sessionKey = 'qik.access-token';

export function createSessionStore(storage?: TokenStorage) {
  return {
    async restore() {
      return (await storage?.read(sessionKey)) ?? null;
    },
    async save(token: string) {
      await storage?.write(sessionKey, token);
    },
    async clear() {
      await storage?.remove(sessionKey);
    },
  };
}
