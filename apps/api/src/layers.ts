import { Layer, Scheduler } from "effect";
import { HttpServer } from "effect/http";
import { AdminRoutes } from "./http/routes/admin.ts";
import { AuthRoutes } from "./http/routes/auth.ts";
import { DeliveryRoutes } from "./http/routes/delivery.ts";
import { HealthRoutes } from "./http/routes/health.ts";
import { ApiKeyService } from "./services/api-keys.ts";
import { AuthService } from "./services/auth.ts";
import { BootstrapService } from "./services/bootstrap.ts";
import { ContentService } from "./services/content.ts";
import { Database } from "./services/database.ts";
import { EmailService } from "./services/email.ts";
import { MediaStorage } from "./services/media-storage.ts";
import { MediaService } from "./services/media.ts";

/**
 * Composable Effect-TS service graph for Loom CMS.
 *
 * Each capability is an independent Lego service layer that depends only on its
 * direct collaborators. Extend Loom by adding new service layers and merging
 * them here.
 */
const CoreInfraLayer = Layer.mergeAll(
  Database.layer,
  EmailService.layer,
  MediaStorage.layer,
);

const DomainServicesLayer = Layer.mergeAll(
  AuthService.layer,
  ApiKeyService.layer,
  ContentService.layer,
  MediaService.layer,
).pipe(Layer.provideMerge(CoreInfraLayer));

export const LoomServicesLayer = BootstrapService.layer.pipe(
  Layer.provideMerge(DomainServicesLayer),
);

const AllRoutesLayer = Layer.mergeAll(
  HealthRoutes,
  AuthRoutes,
  AdminRoutes,
  DeliveryRoutes,
);

const SyncSchedulerLayer = Layer.succeed(
  Scheduler.Scheduler,
  new Scheduler.MixedScheduler("sync"),
);

export const LoomHttpAppLayer = AllRoutesLayer.pipe(
  Layer.provideMerge(LoomServicesLayer),
  Layer.provide(HttpServer.layerServices),
  Layer.provideMerge(SyncSchedulerLayer),
);
