import { Schema } from "effect";

export class ValidationError extends Schema.TaggedError<ValidationError>()("ValidationError", {
  message: Schema.String,
  fields: Schema.optional(Schema.Record(Schema.String, Schema.String)),
}) {}

export class UnauthorizedError extends Schema.TaggedError<UnauthorizedError>()(
  "UnauthorizedError",
  {
    message: Schema.String,
  },
) {}

export class ForbiddenError extends Schema.TaggedError<ForbiddenError>()("ForbiddenError", {
  message: Schema.String,
}) {}

export class NotFoundError extends Schema.TaggedError<NotFoundError>()("NotFoundError", {
  resource: Schema.String,
  id: Schema.String,
  message: Schema.String,
}) {}

export class ConflictError extends Schema.TaggedError<ConflictError>()("ConflictError", {
  message: Schema.String,
}) {}

export class DatabaseError extends Schema.TaggedError<DatabaseError>()("DatabaseError", {
  operation: Schema.String,
  message: Schema.String,
  cause: Schema.optional(Schema.Defect()),
}) {}

export class StorageError extends Schema.TaggedError<StorageError>()("StorageError", {
  operation: Schema.String,
  message: Schema.String,
  cause: Schema.optional(Schema.Defect()),
}) {}

export class EmailDeliveryError extends Schema.TaggedError<EmailDeliveryError>()(
  "EmailDeliveryError",
  {
    message: Schema.String,
    cause: Schema.optional(Schema.Defect()),
  },
) {}

export type LoomError =
  | ValidationError
  | UnauthorizedError
  | ForbiddenError
  | NotFoundError
  | ConflictError
  | DatabaseError
  | StorageError
  | EmailDeliveryError;

export function errorStatus(error: LoomError): number {
  switch (error._tag) {
    case "ValidationError":
      return 400;
    case "UnauthorizedError":
      return 401;
    case "ForbiddenError":
      return 403;
    case "NotFoundError":
      return 404;
    case "ConflictError":
      return 409;
    case "EmailDeliveryError":
      return 502;
    case "DatabaseError":
    case "StorageError":
      return 500;
  }
}

export interface LoomErrorPayload {
  readonly code: LoomError["_tag"];
  readonly error: string;
  readonly fields?: Record<string, string>;
}

export function errorPayload(error: LoomError): LoomErrorPayload {
  if (error._tag === "ValidationError" && error.fields) {
    return {
      code: error._tag,
      error: error.message,
      fields: error.fields,
    };
  }
  return {
    code: error._tag,
    error: error.message,
  };
}
