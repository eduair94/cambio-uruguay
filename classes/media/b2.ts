// A minimal Backblaze B2 client (native API, `fetch` only) for the site's public photo bucket.
//
// Why a bucket at all: Facebook's photo URLs are signed and expire in about four days, so a
// directory that shows a Marketplace listing for weeks cannot keep linking to them. The photo job
// (sync_fb_photos.ts) copies each photo once into `cambio-uruguay-fotos` and the site serves it
// from `https://fotos.cambio-uruguay.com/<name>` (Cloudflare in front: a rewrite rule maps the path
// to `/file/cambio-uruguay-fotos/<name>` on B2, and a cache rule keeps 200s at the edge).
//
// The key in the server's `.env` can only touch that bucket (list, read, write, delete); the
// account's master key never leaves the owner's machine. File names carry a content hash, so a
// name never changes content and the edge can cache it for good.
import crypto from "crypto";

/** Where a stored name is served from (Cloudflare → B2). The app's copy is `FB_PHOTOS_BASE`. */
export const PUBLIC_PHOTOS_BASE = "https://fotos.cambio-uruguay.com/";

export interface B2Config {
  keyId: string;
  appKey: string;
  bucketId: string;
  bucketName: string;
}

type Env = Readonly<Record<string, string | undefined>>;

/** The photo bucket's credentials, or null when the server has none (the job then does nothing). */
export function fbPhotosB2Config(env: Env = process.env): B2Config | null {
  const keyId = env.FB_PHOTOS_B2_KEY_ID?.trim();
  const appKey = env.FB_PHOTOS_B2_APP_KEY?.trim();
  const bucketId = env.FB_PHOTOS_B2_BUCKET_ID?.trim();
  const bucketName = env.FB_PHOTOS_B2_BUCKET?.trim();
  return keyId && appKey && bucketId && bucketName ? { keyId, appKey, bucketId, bucketName } : null;
}

export class B2Error extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

interface Session {
  apiUrl: string;
  token: string;
}

interface UploadTarget {
  uploadUrl: string;
  token: string;
}

export interface B2File {
  fileName: string;
  fileId: string;
  size: number;
}

/** B2 asks for every path segment percent-encoded, with `/` kept. */
const encodeName = (name: string): string => name.split("/").map(encodeURIComponent).join("/");

/** Attempts per upload: B2 asks the client to take a fresh upload URL and try again. */
const UPLOAD_ATTEMPTS = 3;

export class B2Bucket {
  private session: Session | null = null;
  /**
   * Upload URLs nobody is using. One URL serves ONE upload at a time (B2 answers a second one with
   * `auth_token_limit`), so parallel puts each take their own and give it back when they finish.
   */
  private readonly idleUploads: UploadTarget[] = [];

  constructor(private readonly config: B2Config, private readonly fetcher: typeof fetch = fetch) {}

  private async authorize(): Promise<Session> {
    if (this.session) return this.session;
    const basic = Buffer.from(`${this.config.keyId}:${this.config.appKey}`).toString("base64");
    const response = await this.fetcher("https://api.backblazeb2.com/b2api/v3/b2_authorize_account", { headers: { Authorization: `Basic ${basic}` } });
    const body = (await response.json().catch(() => ({}))) as { authorizationToken?: string; apiInfo?: { storageApi?: { apiUrl?: string } }; code?: string };
    const apiUrl = body.apiInfo?.storageApi?.apiUrl;
    if (!response.ok || !body.authorizationToken || !apiUrl) throw new B2Error(response.status, body.code || "unauthorized", "B2 no autorizó la clave");
    this.session = { apiUrl, token: body.authorizationToken };
    return this.session;
  }

  private async call<T>(name: string, payload: unknown): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      const session = await this.authorize();
      const response = await this.fetcher(`${session.apiUrl}/b2api/v3/${name}`, {
        method: "POST",
        headers: { Authorization: session.token, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await response.json().catch(() => ({}))) as T & { code?: string; message?: string };
      if (response.ok) return body;
      // A day-old token: authorize again once.
      if (response.status === 401 && attempt === 0) {
        this.session = null;
        continue;
      }
      throw new B2Error(response.status, body.code || "error", `${name}: ${body.code || response.status}`);
    }
  }

  private async uploadTarget(): Promise<UploadTarget> {
    const idle = this.idleUploads.pop();
    if (idle) return idle;
    const target = await this.call<{ uploadUrl: string; authorizationToken: string }>("b2_get_upload_url", { bucketId: this.config.bucketId });
    return { uploadUrl: target.uploadUrl, token: target.authorizationToken };
  }

  /** Uploads one file; safe to call in parallel. An upload URL that failed is dropped, not reused. */
  async put(fileName: string, bytes: Buffer, contentType: string): Promise<B2File> {
    const sha1 = crypto.createHash("sha1").update(bytes).digest("hex");
    for (let attempt = 1; ; attempt++) {
      // A retry always asks for a fresh URL: the idle ones may be as stale as the one that failed.
      if (attempt > 1) this.idleUploads.length = 0;
      const upload = await this.uploadTarget();
      let response: Response | null = null;
      try {
        response = await this.fetcher(upload.uploadUrl, {
          method: "POST",
          headers: {
            Authorization: upload.token,
            "X-Bz-File-Name": encodeName(fileName),
            "Content-Type": contentType,
            "Content-Length": String(bytes.length),
            "X-Bz-Content-Sha1": sha1,
          },
          body: new Uint8Array(bytes),
        });
      } catch {
        response = null;
      }
      const body = response ? ((await response.json().catch(() => ({}))) as { fileId?: string; fileName?: string; contentLength?: number; code?: string }) : {};
      if (response?.ok && body.fileId) {
        this.idleUploads.push(upload);
        return { fileName: body.fileName || fileName, fileId: body.fileId, size: body.contentLength ?? bytes.length };
      }
      const retryable = !response || response.status === 401 || response.status === 408 || response.status >= 500 || body.code === "auth_token_limit";
      if (attempt < UPLOAD_ATTEMPTS && retryable) continue;
      throw new B2Error(response?.status ?? 0, body.code || "upload_failed", `b2 upload: ${body.code || response?.status || "sin respuesta"}`);
    }
  }

  /** Every file name under `prefix` (all of them, page by page). */
  async list(prefix: string): Promise<B2File[]> {
    const out: B2File[] = [];
    let startFileName: string | null = null;
    do {
      const page: { files?: Array<{ fileName: string; fileId: string; contentLength: number; action?: string }>; nextFileName?: string | null } =
        await this.call("b2_list_file_names", { bucketId: this.config.bucketId, prefix, maxFileCount: 1000, ...(startFileName ? { startFileName } : {}) });
      for (const file of page.files ?? []) if (file.action !== "folder") out.push({ fileName: file.fileName, fileId: file.fileId, size: file.contentLength });
      startFileName = page.nextFileName ?? null;
    } while (startFileName);
    return out;
  }

  /** Deletes one stored version. A file that is already gone is not an error. */
  async remove(file: Pick<B2File, "fileName" | "fileId">): Promise<void> {
    try {
      await this.call("b2_delete_file_version", { fileName: file.fileName, fileId: file.fileId });
    } catch (error) {
      if (error instanceof B2Error && (error.status === 404 || error.code === "file_not_present")) return;
      throw error;
    }
  }
}
