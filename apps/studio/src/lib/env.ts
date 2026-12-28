export function getApiUrl(): string {
  const fromVite = import.meta.env.VITE_LOOM_API_URL;
  if (fromVite && fromVite.trim() !== "") {
    return fromVite.replace(/\/+$/, "");
  }
  return "http://localhost:8787";
}

export function getAuthBaseUrl(): string {
  if (typeof window !== "undefined") {
    return window.location.origin;
  }
  return getApiUrl();
}

export function getWebUrl(): string | null {
  const fromVite = import.meta.env.VITE_LOOM_WEB_URL;
  if (fromVite && fromVite.trim() !== "") {
    return fromVite.replace(/\/+$/, "");
  }
  if (import.meta.env.DEV) {
    return "http://localhost:3000";
  }
  return null;
}
