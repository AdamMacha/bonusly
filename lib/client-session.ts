let cachedSessionPromise: Promise<boolean> | null = null;
let cachedAuthState: boolean | null = null;

/**
 * Lehká sdílená cache přihlášení uživatele na klientu.
 * Udržuje všech 577+ stránek 100% statických (ISR), přitom /api/auth/session
 * volá na jedno načtení stránky maximálně jednou.
 */
export function getCachedAuthState(): boolean | null {
  return cachedAuthState;
}

export function fetchClientAuthState(): Promise<boolean> {
  if (cachedAuthState !== null) {
    return Promise.resolve(cachedAuthState);
  }
  if (!cachedSessionPromise) {
    cachedSessionPromise = fetch("/api/auth/session", { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        cachedAuthState = Boolean(data?.user);
        return cachedAuthState;
      })
      .catch(() => {
        cachedAuthState = false;
        return false;
      });
  }
  return cachedSessionPromise;
}
