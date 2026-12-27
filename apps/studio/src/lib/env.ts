export function getApiUrl(): string {
  const fromVite = import.meta.env.VITE_LOOM_API_URL as string | undefined;
  if (fromVite && fromVite.trim() !== "") {
    return fromVite.replace(/\/+$/, "");
  }
  return "http://localhost:8787";
}

export function getWebUrl(): string {
  const fromVite = import.meta.env.VITE_LOOM_WEB_URL as string | undefined;
  if (fromVite && fromVite.trim() !== "") {
    return fromVite.replace(/\/+$/, "");
  }
  return "http://localhost:3000";
}
