// Loom Single Cloudflare Worker JSPI Host Shim (~260 LOC).
// Bridges Cloudflare D1, R2, Images, Email Service, and audited WebCrypto into `worker.wasm`.
// Uses a bounded WASM instance pool (max 4 per isolate) for concurrency safety & bounded memory.
import workerWasm from "./worker.wasm";

const te = new TextEncoder();
const td = new TextDecoder("utf-8");
const MAX_POOL = 4;

class BinWriter {
  constructor(initialCap = 256) {
    this.buf = new Uint8Array(initialCap);
    this.view = new DataView(this.buf.buffer);
    this.len = 0;
  }
  ensure(extra) {
    if (this.len + extra <= this.buf.byteLength) return;
    let nextCap = this.buf.byteLength * 2;
    while (nextCap < this.len + extra) nextCap *= 2;
    const next = new Uint8Array(nextCap);
    next.set(this.buf.subarray(0, this.len));
    this.buf = next;
    this.view = new DataView(this.buf.buffer);
  }
  u8(v) { this.ensure(1); this.buf[this.len++] = v & 0xff; }
  u32(v) { this.ensure(4); this.view.setUint32(this.len, v >>> 0, true); this.len += 4; }
  i64(v) { this.ensure(8); this.view.setBigInt64(this.len, BigInt(v), true); this.len += 8; }
  f64(v) { this.ensure(8); this.view.setFloat64(this.len, v, true); this.len += 8; }
  str(s) { const b = te.encode(String(s ?? "")); this.u32(b.byteLength); this.bytes(b); }
  bytes(arr) { this.ensure(arr.byteLength); this.buf.set(arr, this.len); this.len += arr.byteLength; }
  finish() { return this.buf.subarray(0, this.len); }
}

class BinReader {
  constructor(bytes) {
    this.bytes = bytes;
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    this.pos = 0;
  }
  u8() { return this.bytes[this.pos++]; }
  u16() { const v = this.view.getUint16(this.pos, true); this.pos += 2; return v; }
  u32() { const v = this.view.getUint32(this.pos, true); this.pos += 4; return v; }
  i64() { const v = this.view.getBigInt64(this.pos, true); this.pos += 8; return Number(v); }
  f64() { const v = this.view.getFloat64(this.pos, true); this.pos += 8; return v; }
  str() { const n = this.u32(); const s = td.decode(this.bytes.subarray(this.pos, this.pos + n)); this.pos += n; return s; }
  slice() { const n = this.u32(); const out = this.bytes.slice(this.pos, this.pos + n); this.pos += n; return out; }
}

function decodeD1Request(bytes) {
  const r = new BinReader(bytes);
  const kind = r.u8();
  const sql = r.str();
  if (kind === 2) return { kind, sql, params: [] };
  const count = r.u32();
  const params = new Array(count);
  for (let i = 0; i < count; i++) {
    const tag = r.u8();
    if (tag === 0) params[i] = null;
    else if (tag === 1) params[i] = r.i64();
    else if (tag === 2) params[i] = r.f64();
    else if (tag === 3) params[i] = r.str();
    else if (tag === 4) params[i] = r.slice();
  }
  return { kind, sql, params };
}

function encodeD1Rows(result) {
  const rows = result.results || [];
  const cols = rows.length > 0 ? Object.keys(rows[0]) : [];
  const w = new BinWriter(512);
  w.u32(cols.length);
  for (const c of cols) w.str(c);
  w.u32(rows.length);
  for (const row of rows) {
    for (const c of cols) {
      const val = row[c];
      if (val === null || val === undefined) w.u8(0);
      else if (typeof val === "number") {
        if (Number.isInteger(val)) { w.u8(1); w.i64(val); }
        else { w.u8(2); w.f64(val); }
      } else if (typeof val === "boolean") { w.u8(1); w.i64(val ? 1 : 0); }
      else if (typeof val === "string") { w.u8(3); w.str(val); }
      else if (val instanceof Uint8Array) { w.u8(4); w.u32(val.byteLength); w.bytes(val); }
      else if (Array.isArray(val)) { const u = new Uint8Array(val); w.u8(4); w.u32(u.byteLength); w.bytes(u); }
      else { w.u8(3); w.str(String(val)); }
    }
  }
  return w.finish();
}

function mapD1Error(err) {
  const msg = String(err?.message || err || "");
  if (msg.includes("UNIQUE constraint failed")) return -2;
  if (msg.includes("FOREIGN KEY constraint failed")) return -3;
  if (msg.includes("constraint failed")) return -4;
  if (msg.includes("syntax error")) return -5;
  return -6;
}

// ── Bounded WASM Instance Pool (Safe JSPI Concurrency) ──────────────────────

const idlePool = [];
const waiters = [];
let createdCount = 0;

async function spawnSlot() {
  const slot = {
    env: null,
    ex: null,
    handle: null,
    d1Resp: new Uint8Array(0),
    r2Resp: new Uint8Array(0),
    httpResp: new Uint8Array(0),
  };

  const readMem = (ptr, len) => new Uint8Array(slot.ex.memory.buffer, ptr >>> 0, len >>> 0);
  const readStr = (ptr, len) => td.decode(readMem(ptr, len));

  const imports = {
    env: {
      cf_d1_call: new WebAssembly.Suspending(async (reqPtr, reqLen) => {
        try {
          const reqCopy = readMem(reqPtr, reqLen).slice();
          const { kind, sql, params } = decodeD1Request(reqCopy);
          if (kind === 2) {
            await slot.env.DB.exec(sql);
            slot.d1Resp = new Uint8Array(0);
            return 0;
          }
          const stmt = params.length > 0 ? slot.env.DB.prepare(sql).bind(...params) : slot.env.DB.prepare(sql);
          if (kind === 0) {
            const res = await stmt.run();
            const w = new BinWriter(16);
            w.i64(res?.meta?.changes ?? 0);
            slot.d1Resp = w.finish();
            return slot.d1Resp.byteLength;
          }
          const res = await stmt.all();
          slot.d1Resp = encodeD1Rows(res);
          return slot.d1Resp.byteLength;
        } catch (err) {
          console.error("[loom] D1 error:", err);
          slot.d1Resp = new Uint8Array(0);
          return mapD1Error(err);
        }
      }),
      cf_d1_take: (outPtr, outCap) => {
        if (slot.d1Resp.byteLength > (outCap >>> 0)) return -1;
        readMem(outPtr, slot.d1Resp.byteLength).set(slot.d1Resp);
        const n = slot.d1Resp.byteLength;
        slot.d1Resp = new Uint8Array(0);
        return n;
      },
      cf_r2_put: new WebAssembly.Suspending(async (kPtr, kLen, ctPtr, ctLen, dPtr, dLen) => {
        try {
          const key = readStr(kPtr, kLen);
          const contentType = readStr(ctPtr, ctLen);
          const data = readMem(dPtr, dLen).slice();
          await slot.env.MEDIA.put(key, data, { httpMetadata: { contentType } });
          return 0;
        } catch (err) {
          console.error("[loom] R2 put error:", err);
          return -1;
        }
      }),
      cf_r2_get: new WebAssembly.Suspending(async (kPtr, kLen) => {
        try {
          const key = readStr(kPtr, kLen);
          const obj = await slot.env.MEDIA.get(key);
          if (!obj) { slot.r2Resp = new Uint8Array(0); return 0; }
          const bytes = new Uint8Array(await obj.arrayBuffer());
          const w = new BinWriter(bytes.byteLength + 128);
          w.str(obj.httpMetadata?.contentType || "application/octet-stream");
          w.str(obj.httpEtag || "");
          w.bytes(bytes);
          slot.r2Resp = w.finish();
          return slot.r2Resp.byteLength;
        } catch (err) {
          console.error("[loom] R2 get error:", err);
          return -1;
        }
      }),
      cf_r2_take: (outPtr, outCap) => {
        if (slot.r2Resp.byteLength > (outCap >>> 0)) return -1;
        readMem(outPtr, slot.r2Resp.byteLength).set(slot.r2Resp);
        const n = slot.r2Resp.byteLength;
        slot.r2Resp = new Uint8Array(0);
        return n;
      },
      cf_r2_del: new WebAssembly.Suspending(async (kPtr, kLen) => {
        try {
          await slot.env.MEDIA.delete(readStr(kPtr, kLen));
          return 0;
        } catch (err) {
          console.error("[loom] R2 delete error:", err);
          return -1;
        }
      }),
      cf_email_otp: new WebAssembly.Suspending(async (toPtr, toLen, codePtr, codeLen, purpPtr, purpLen) => {
        const to = readStr(toPtr, toLen);
        const code = readStr(codePtr, codeLen);
        const purpose = readStr(purpPtr, purpLen);
        const isProd = slot.env.LOOM_ENV === "production";
        if (!isProd) {
          console.log(`\n[Loom Auth OTP] (${purpose}) ${to} -> ${code}\n`);
          return 0;
        }
        try {
          const from = slot.env.LOOM_FROM_EMAIL || "auth@example.com";
          if (slot.env.EMAIL && typeof slot.env.EMAIL.send === "function") {
            await slot.env.EMAIL.send({
              from,
              to,
              subject: `Your Loom Studio sign-in code: ${code}`,
              text: `Use this 6-digit code to sign in to Loom Studio: ${code}\n\nThis code expires in 10 minutes.`,
            });
          } else {
            console.log(`[Loom Auth OTP] ${to} -> ${code}`);
          }
          return 0;
        } catch (err) {
          console.error("[loom] Email error:", err);
          return -1;
        }
      }),
      cf_crypto_random: (outPtr, outLen) => {
        crypto.getRandomValues(readMem(outPtr, outLen));
        return outLen >>> 0;
      },
      cf_crypto_sha256: new WebAssembly.Suspending(async (dPtr, dLen, outPtr, outLen) => {
        const copy = readMem(dPtr, dLen).slice();
        const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", copy));
        readMem(outPtr, Math.min(outLen >>> 0, 32)).set(digest);
        return 32;
      }),
      cf_crypto_hmac: new WebAssembly.Suspending(async (kPtr, kLen, dPtr, dLen, outPtr, outLen) => {
        const keyCopy = readMem(kPtr, kLen).slice();
        const dataCopy = readMem(dPtr, dLen).slice();
        const cryptoKey = await crypto.subtle.importKey("raw", keyCopy, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
        const sig = new Uint8Array(await crypto.subtle.sign("HMAC", cryptoKey, dataCopy));
        readMem(outPtr, Math.min(outLen >>> 0, 32)).set(sig);
        return 32;
      }),
      cf_now_ms: () => BigInt(Date.now()),
      cf_now_iso: (outPtr, outCap) => {
        const b = te.encode(new Date().toISOString());
        if (b.byteLength > (outCap >>> 0)) return -1;
        readMem(outPtr, b.byteLength).set(b);
        return b.byteLength;
      },
      cf_env_get: (nPtr, nLen, outPtr, outCap) => {
        const name = readStr(nPtr, nLen);
        const val = slot.env?.[name];
        if (val === undefined || val === null || typeof val !== "string") return 0;
        const b = te.encode(val);
        if (b.byteLength > (outCap >>> 0)) return -1;
        readMem(outPtr, b.byteLength).set(b);
        return b.byteLength;
      },
      cf_resp_set: (dPtr, dLen) => {
        slot.httpResp = readMem(dPtr, dLen).slice();
        return slot.httpResp.byteLength;
      },
    },
  };

  const inst = await WebAssembly.instantiate(workerWasm, imports);
  slot.ex = inst.exports;
  if (typeof slot.ex.__wasm_call_ctors === "function") slot.ex.__wasm_call_ctors();
  slot.handle = WebAssembly.promising(slot.ex.bw_handle_http);
  return slot;
}

async function acquireSlot() {
  if (idlePool.length > 0) return idlePool.pop();
  if (createdCount < MAX_POOL) {
    createdCount++;
    try {
      return await spawnSlot();
    } catch (err) {
      createdCount--;
      throw err;
    }
  }
  return await new Promise((resolve) => waiters.push(resolve));
}

function releaseSlot(slot, poisoned) {
  slot.env = null;
  slot.d1Resp = new Uint8Array(0);
  slot.r2Resp = new Uint8Array(0);
  slot.httpResp = new Uint8Array(0);
  if (poisoned) {
    createdCount--;
    if (waiters.length > 0) {
      acquireSlot().then((fresh) => waiters.shift()(fresh));
    }
    return;
  }
  if (waiters.length > 0) waiters.shift()(slot);
  else idlePool.push(slot);
}

async function serveMediaStream(env, request, info) {
  const obj = await env.MEDIA.get(info.r2Key);
  if (!obj) return new Response("Not Found", { status: 404 });

  const hasTransform =
    info.mimeType.startsWith("image/") &&
    info.mimeType !== "image/svg+xml" &&
    (info.width > 0 || info.height > 0 || info.fit || info.format || info.quality > 0);

  if (hasTransform && env.IMAGES && typeof env.IMAGES.input === "function") {
    try {
      const tx = {};
      if (info.width > 0) tx.width = info.width;
      if (info.height > 0) tx.height = info.height;
      if (info.fit) tx.fit = info.fit;
      const accept = request.headers.get("accept") || "";
      let format = info.format || "auto";
      if (format === "auto") {
        format = accept.includes("image/avif") ? "image/avif" : accept.includes("image/webp") ? "image/webp" : info.mimeType;
      } else if (!format.startsWith("image/")) {
        format = `image/${format}`;
      }
      const outOpts = { format };
      if (info.quality > 0) outOpts.quality = info.quality;
      const transformed = await env.IMAGES.input(obj.body).transform(tx).output(outOpts);
      const res = transformed.response();
      const headers = new Headers(res.headers);
      headers.set("cache-control", "public, max-age=31536000, immutable");
      headers.set("access-control-allow-origin", "*");
      headers.set("vary", "Accept");
      return new Response(res.body, { status: res.status, headers });
    } catch (err) {
      console.warn("[loom] Cloudflare Images fallback to raw R2:", err);
      const fallbackObj = await env.MEDIA.get(info.r2Key);
      if (!fallbackObj) return new Response("Not Found", { status: 404 });
      return new Response(fallbackObj.body, {
        status: 200,
        headers: {
          "content-type": info.mimeType,
          "cache-control": "public, max-age=31536000, immutable",
          "access-control-allow-origin": "*",
          etag: fallbackObj.httpEtag,
        },
      });
    }
  }

  return new Response(obj.body, {
    status: 200,
    headers: {
      "content-type": info.mimeType,
      "cache-control": "public, max-age=31536000, immutable",
      "access-control-allow-origin": "*",
      etag: obj.httpEtag,
    },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const w = new BinWriter(1024);

    let contentType = request.headers.get("content-type") || "";
    let uploadFilename = "";
    let uploadFolder = "library";
    let uploadAlt = "";
    let bodyBytes = new Uint8Array(0);

    if (request.method === "POST" && url.pathname === "/api/admin/media" && contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      if (file && typeof file.arrayBuffer === "function") {
        uploadFilename = typeof file.name === "string" && file.name ? file.name : "upload.bin";
        contentType = file.type || "application/octet-stream";
        bodyBytes = new Uint8Array(await file.arrayBuffer());
      }
      const folder = form.get("folder");
      const alt = form.get("alt");
      if (typeof folder === "string" && folder) uploadFolder = folder;
      if (typeof alt === "string") uploadAlt = alt;
    } else if (request.method !== "GET" && request.method !== "HEAD" && request.method !== "OPTIONS") {
      bodyBytes = new Uint8Array(await request.arrayBuffer());
    }

    w.str(request.method.toUpperCase());
    w.str(url.pathname || "/");
    w.str((url.search || "").replace(/^\?/, ""));
    w.str(request.headers.get("host") || url.host);
    w.str(request.headers.get("cookie") || "");
    w.str(request.headers.get("origin") || "");
    w.str(request.headers.get("sec-fetch-site") || "");
    w.str(request.headers.get("authorization") || "");
    w.str(request.headers.get("if-none-match") || "");
    w.str(contentType);
    w.str(uploadFilename);
    w.str(uploadFolder);
    w.str(uploadAlt);
    w.u32(bodyBytes.byteLength);
    w.bytes(bodyBytes);
    const reqFrame = w.finish();

    const slot = await acquireSlot();
    let poisoned = false;
    try {
      slot.env = env;
      const cap = Math.max(reqFrame.byteLength, 1);
      const ptr = slot.ex.blood_alloc(cap, 16) >>> 0;
      new Uint8Array(slot.ex.memory.buffer, ptr, reqFrame.byteLength).set(reqFrame);
      try {
        await slot.handle(ptr, reqFrame.byteLength);
      } finally {
        slot.ex.blood_free(ptr, cap);
      }

      const r = new BinReader(slot.httpResp);
      const kind = r.u8();
      if (kind === 1) {
        const info = {
          r2Key: r.str(),
          mimeType: r.str(),
          width: r.u32(),
          height: r.u32(),
          fit: r.str(),
          format: r.str(),
          quality: r.u32(),
        };
        return await serveMediaStream(env, request, info);
      }
      const status = r.u16();
      const hdrCount = r.u32();
      const headers = new Headers();
      for (let i = 0; i < hdrCount; i++) {
        headers.append(r.str(), r.str());
      }
      const respBody = r.slice();
      const noBody = status === 204 || status === 304 || status < 200;
      return new Response(noBody ? null : respBody, { status, headers });
    } catch (err) {
      poisoned = true;
      console.error("[loom] WASM worker error:", err);
      return new Response(JSON.stringify({ error: "Internal worker error" }), {
        status: 500,
        headers: { "content-type": "application/json" },
      });
    } finally {
      releaseSlot(slot, poisoned);
    }
  },
};
