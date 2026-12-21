import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, ApiError, type Profile, type Role } from "./api";

interface Session {
  /** undefined while we're still finding out, null when signed out */
  me: Profile | null | undefined;
  expired: boolean;
  loadError: string | null;
  refresh: () => Promise<Profile | null>;
  signIn: (email: string, password: string) => Promise<Profile | null>;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<Session>(null!);
export const useSession = () => useContext(SessionContext);

export const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchProfile(): Promise<Profile | null> {
  // The API creates the profile just after the account, so a brand new one can be briefly missing
  for (let attempt = 0; ; attempt++) {
    try {
      const { data, role } = await api<{ data: Omit<Profile, "role">; role: Role }>("/profile");
      return { ...data, role };
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null;
      if (error instanceof ApiError && error.status === 404 && attempt < 5) {
        await wait(300);
        continue;
      }
      throw error;
    }
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Profile | null | undefined>(undefined);
  const [expired, setExpired] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const profile = await fetchProfile();
    setMe(profile);
    if (profile) setExpired(false);
    return profile;
  }, []);

  useEffect(() => {
    refresh().catch((error) => {
      setLoadError(error.message);
      setMe(null);
    });
  }, [refresh]);

  useEffect(() => {
    const onEnded = () =>
      setMe((current) => {
        if (current) setExpired(true);
        return current ? null : current;
      });
    window.addEventListener("session-ended", onEnded);
    return () => window.removeEventListener("session-ended", onEnded);
  }, []);

  const signIn = async (email: string, password: string) => {
    await api("/auth/login", "POST", { email, password });
    return refresh();
  };

  const signOut = async () => {
    await api("/auth/logout", "POST");
    setExpired(false);
    setMe(null);
  };

  return (
    <SessionContext.Provider value={{ me, expired, loadError, refresh, signIn, signOut }}>
      {children}
    </SessionContext.Provider>
  );
}
