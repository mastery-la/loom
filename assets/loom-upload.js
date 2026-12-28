// blood-web opaque hook for multipart media uploads into R2 (/api/admin/media).
const listeners = new WeakMap();

export default {
  mounted(el, ctx) {
    const input = el.querySelector('input[type="file"]');
    if (!input) return;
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
          ctx.push("upload_error", text || `Upload failed (${res.status})`);
        } else {
          ctx.push("uploaded", file.name);
        }
      } catch (err) {
        ctx.push("upload_error", String(err?.message || err));
      } finally {
        input.value = "";
      }
    };
    input.addEventListener("change", onChange);
    listeners.set(el, { input, onChange });
  },
  destroyed(el) {
    const entry = listeners.get(el);
    if (entry) {
      entry.input.removeEventListener("change", entry.onChange);
      listeners.delete(el);
    }
  },
};
