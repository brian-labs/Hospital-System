"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { loadSession, type Session } from "./session";

/** Returns the logged-in session, or sends the user to /login. null while loading. */
export function useSession(): Session | null {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    const current = loadSession();
    if (!current) {
      router.replace("/login");
      return;
    }
    // sessionStorage only exists in the browser, so it can only be read after mount
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSession(current);
  }, [router]);

  return session;
}
