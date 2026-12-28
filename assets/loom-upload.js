// Tiny blood-web opaque hook for multipart media uploads into R2 (/api/admin/media).
export function mount(el, _config, send) {
  const input = el.querySelector('input[type="file"]');
  if (!input) return () => {};
  const onChange = async () => {
    const file = input.files && input.files[0];
    if (!file) return;
    try {
      const form = new FormData();
      form.append("file", file, file.name);
      form.append("folder", "library");
      const res = await fetch("/api/admin/media", { method: "POST", body: form });
      if (!res.ok) {
        const text = await res.text();
        send("upload_error", text || `Upload failed (${res.status})`);
      } else {
        send("uploaded", file.name);
      }
    } catch (err) {
      send("upload_error", String(err?.message || err));
    } finally {
      input.value = "";
    }
  };
  input.addEventListener("change", onChange);
  return () => input.removeEventListener("change", onChange);
}
