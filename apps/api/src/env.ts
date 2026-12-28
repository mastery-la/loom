import { Context } from "effect";

export interface LoomWorkerEnv {
  readonly DB: D1Database;
  readonly MEDIA: R2Bucket;
  readonly IMAGES?: ImagesBinding;
  readonly EMAIL?: SendEmail;
  readonly BETTER_AUTH_SECRET: string;
  readonly LOOM_FROM_EMAIL?: string;
  readonly LOOM_ADMIN_EMAILS?: string;
  readonly LOOM_CF_IMAGES_HASH?: string;
  readonly LOOM_API_URL?: string;
  readonly LOOM_STUDIO_URL?: string;
  readonly LOOM_WEB_URL?: string;
  readonly LOOM_ALLOWED_ORIGINS?: string;
  readonly LOOM_ENV?: string;
}

export interface LoomRuntimeContext {
  readonly env: LoomWorkerEnv;
  readonly ctx: ExecutionContext;
}

export class LoomEnv extends Context.Service<LoomEnv, LoomRuntimeContext>()("loom/api/LoomEnv") {}
