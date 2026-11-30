import { ApolloProvider } from '@apollo/client/react';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { deviceSession } from '@/core/auth/device-session';
import { createGraphqlClient, loginMutation, type LoginInput } from '@/core/graphql/client';

interface SessionControls {
  ready: boolean;
  signedIn: boolean;
  busy: boolean;
  error: string | null;
  signIn(input: LoginInput): Promise<boolean>;
  signOut(): Promise<void>;
}

const SessionContext = createContext<SessionControls | null>(null);

export function useSession() {
  return useContext(SessionContext);
}

export function SessionProvider({ uri, children }: { uri: string; children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef(false);
  const client = useMemo(() => createGraphqlClient(uri, undefined, token ?? undefined), [uri, token]);

  useEffect(() => {
    let active = true;
    void deviceSession.restore().then(
      (stored) => { if (active) setToken(stored); },
      () => { if (active) setError('No se pudo restaurar la sesión.'); },
    ).finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);

  async function signIn(input: LoginInput) {
    if (!ready || token || pending.current) return false;
    pending.current = true;
    setBusy(true);
    setError(null);
    try {
      const { data } = await client.mutate({ ...loginMutation, variables: { input } });
      const session = data?.login;
      if (!session?.accessToken || session.tokenType.toLowerCase() !== 'bearer') {
        throw new Error('Respuesta de autenticación inesperada.');
      }
      try {
        await deviceSession.save(session.accessToken);
      } catch {
        setError('No se pudo guardar la sesión en este dispositivo.');
        return false;
      }
      setToken(session.accessToken);
      return true;
    } catch {
      setError('No se pudo iniciar sesión. Revisa tus credenciales y tu conexión.');
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function signOut() {
    if (!token || pending.current) return;
    pending.current = true;
    setBusy(true);
    setError(null);
    try {
      await deviceSession.clear();
      setToken(null);
    } catch {
      setError('No se pudo cerrar la sesión. Inténtalo de nuevo.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <SessionContext.Provider value={{ ready, signedIn: token !== null, busy, error, signIn, signOut }}>
      <ApolloProvider client={client}>{children}</ApolloProvider>
    </SessionContext.Provider>
  );
}
