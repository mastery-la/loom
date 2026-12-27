import { Schema } from "effect";

export type FieldKind =
  | "text"
  | "textarea"
  | "richText"
  | "slug"
  | "number"
  | "boolean"
  | "date"
  | "select"
  | "media"
  | "relation"
  | "tags"
  | "json";

export interface MediaReference {
  readonly id: string;
  readonly url: string;
  readonly alt?: string;
  readonly width?: number | null;
  readonly height?: number | null;
  readonly mimeType?: string;
}

export interface SelectOption<V extends string = string> {
  readonly label: string;
  readonly value: V;
}

export interface BaseFieldOptions {
  readonly label: string;
  readonly description?: string;
  readonly placeholder?: string;
  readonly required?: boolean;
}

export interface FieldDefinition<TValue = unknown, TKind extends FieldKind = FieldKind> {
  readonly kind: TKind;
  readonly label: string;
  readonly description?: string;
  readonly placeholder?: string;
  readonly required: boolean;
  readonly defaultValue?: TValue;
  readonly meta?: Record<string, unknown>;
  readonly _type?: TValue;
}

export type FieldMap = Record<string, FieldDefinition<any, any>>;

type InferFieldValue<F> = F extends FieldDefinition<infer V, any> ? V : never;

export type InferFields<F extends FieldMap> = {
  [K in keyof F as F[K]["required"] extends true ? K : never]: InferFieldValue<F[K]>;
} & {
  [K in keyof F as F[K]["required"] extends true ? never : K]?: InferFieldValue<F[K]>;
};

export const f = {
  text: <const R extends boolean = false>(
    options: BaseFieldOptions & { readonly required?: R; readonly maxLength?: number; readonly defaultValue?: string },
  ): FieldDefinition<string, "text"> & { readonly required: R } => ({
    kind: "text",
    label: options.label,
    description: options.description,
    placeholder: options.placeholder,
    required: (options.required ?? false) as R,
    defaultValue: options.defaultValue,
    meta: options.maxLength ? { maxLength: options.maxLength } : undefined,
  }),

  textarea: <const R extends boolean = false>(
    options: BaseFieldOptions & { readonly required?: R; readonly rows?: number; readonly defaultValue?: string },
  ): FieldDefinition<string, "textarea"> & { readonly required: R } => ({
    kind: "textarea",
    label: options.label,
    description: options.description,
    placeholder: options.placeholder,
    required: (options.required ?? false) as R,
    defaultValue: options.defaultValue,
    meta: { rows: options.rows ?? 3 },
  }),

  richText: <const R extends boolean = false>(
    options: BaseFieldOptions & { readonly required?: R; readonly defaultValue?: string },
  ): FieldDefinition<string, "richText"> & { readonly required: R } => ({
    kind: "richText",
    label: options.label,
    description: options.description,
    placeholder: options.placeholder,
    required: (options.required ?? false) as R,
    defaultValue: options.defaultValue,
  }),

  slug: <const R extends boolean = true>(
    options: BaseFieldOptions & { readonly required?: R; readonly from?: string },
  ): FieldDefinition<string, "slug"> & { readonly required: R } => ({
    kind: "slug",
    label: options.label,
    description: options.description,
    placeholder: options.placeholder ?? "my-entry-slug",
    required: (options.required ?? true) as R,
    meta: { from: options.from ?? "title" },
  }),

  number: <const R extends boolean = false>(
    options: BaseFieldOptions & {
      readonly required?: R;
      readonly min?: number;
      readonly max?: number;
      readonly step?: number;
      readonly defaultValue?: number;
    },
  ): FieldDefinition<number, "number"> & { readonly required: R } => ({
    kind: "number",
    label: options.label,
    description: options.description,
    placeholder: options.placeholder,
    required: (options.required ?? false) as R,
    defaultValue: options.defaultValue,
    meta: { min: options.min, max: options.max, step: options.step },
  }),

  boolean: (
    options: BaseFieldOptions & { readonly defaultValue?: boolean },
  ): FieldDefinition<boolean, "boolean"> & { readonly required: false } => ({
    kind: "boolean",
    label: options.label,
    description: options.description,
    required: false,
    defaultValue: options.defaultValue ?? false,
  }),

  date: <const R extends boolean = false>(
    options: BaseFieldOptions & { readonly required?: R; readonly defaultValue?: string },
  ): FieldDefinition<string, "date"> & { readonly required: R } => ({
    kind: "date",
    label: options.label,
    description: options.description,
    placeholder: options.placeholder,
    required: (options.required ?? false) as R,
    defaultValue: options.defaultValue,
  }),

  select: <const O extends readonly SelectOption<string>[], const R extends boolean = false>(
    options: BaseFieldOptions & {
      readonly required?: R;
      readonly options: O;
      readonly defaultValue?: O[number]["value"];
    },
  ): FieldDefinition<O[number]["value"], "select"> & { readonly required: R } => ({
    kind: "select",
    label: options.label,
    description: options.description,
    placeholder: options.placeholder,
    required: (options.required ?? false) as R,
    defaultValue: options.defaultValue,
    meta: { options: options.options },
  }),

  media: <const R extends boolean = false>(
    options: BaseFieldOptions & { readonly required?: R; readonly accept?: string },
  ): FieldDefinition<MediaReference | null, "media"> & { readonly required: R } => ({
    kind: "media",
    label: options.label,
    description: options.description,
    required: (options.required ?? false) as R,
    defaultValue: null,
    meta: { accept: options.accept ?? "image/*" },
  }),

  relation: <const R extends boolean = false>(
    options: BaseFieldOptions & { readonly required?: R; readonly collection: string },
  ): FieldDefinition<string | null, "relation"> & { readonly required: R } => ({
    kind: "relation",
    label: options.label,
    description: options.description,
    required: (options.required ?? false) as R,
    defaultValue: null,
    meta: { collection: options.collection },
  }),

  tags: (
    options: BaseFieldOptions & { readonly defaultValue?: readonly string[] },
  ): FieldDefinition<readonly string[], "tags"> & { readonly required: false } => ({
    kind: "tags",
    label: options.label,
    description: options.description,
    placeholder: options.placeholder ?? "design, editorial, launch",
    required: false,
    defaultValue: options.defaultValue ?? [],
  }),

  json: <const R extends boolean = false>(
    options: BaseFieldOptions & { readonly required?: R; readonly defaultValue?: Record<string, unknown> },
  ): FieldDefinition<Record<string, unknown>, "json"> & { readonly required: R } => ({
    kind: "json",
    label: options.label,
    description: options.description,
    required: (options.required ?? false) as R,
    defaultValue: options.defaultValue,
  }),
};

export const MediaReferenceSchema = Schema.Struct({
  id: Schema.String,
  url: Schema.String,
  alt: Schema.optional(Schema.String),
  width: Schema.optional(Schema.NullOr(Schema.Number)),
  height: Schema.optional(Schema.NullOr(Schema.Number)),
  mimeType: Schema.optional(Schema.String),
});

export interface SerializedField {
  readonly name: string;
  readonly kind: FieldKind;
  readonly label: string;
  readonly description?: string;
  readonly placeholder?: string;
  readonly required: boolean;
  readonly defaultValue?: unknown;
  readonly meta?: Record<string, unknown>;
}

export function serializeFields(fields: FieldMap): SerializedField[] {
  return Object.entries(fields).map(([name, field]) => ({
    name,
    kind: field.kind,
    label: field.label,
    description: field.description,
    placeholder: field.placeholder,
    required: field.required,
    defaultValue: field.defaultValue,
    meta: field.meta,
  }));
}

export function validateFieldData(
  fields: FieldMap,
  input: Record<string, unknown>,
  options?: { readonly partial?: boolean },
): { readonly ok: true; readonly data: Record<string, unknown> } | { readonly ok: false; readonly errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const data: Record<string, unknown> = {};

  for (const [name, field] of Object.entries(fields)) {
    const raw = input[name];
    const isEmpty =
      raw === undefined ||
      raw === null ||
      (typeof raw === "string" && raw.trim() === "");

    if (isEmpty) {
      if (field.required && !options?.partial) {
        errors[name] = `${field.label} is required`;
      } else if (field.defaultValue !== undefined) {
        data[name] = field.defaultValue;
      } else {
        data[name] = field.kind === "boolean" ? false : field.kind === "tags" ? [] : null;
      }
      continue;
    }

    switch (field.kind) {
      case "text":
      case "textarea":
      case "richText":
      case "slug":
      case "date": {
        if (typeof raw !== "string") {
          errors[name] = `${field.label} must be text`;
        } else {
          const maxLen = typeof field.meta?.maxLength === "number" ? field.meta.maxLength : undefined;
          if (maxLen && raw.length > maxLen) {
            errors[name] = `${field.label} must be at most ${maxLen} characters`;
          } else {
            data[name] = raw;
          }
        }
        break;
      }
      case "number": {
        const parsed = typeof raw === "number" ? raw : Number(raw);
        if (Number.isNaN(parsed)) {
          errors[name] = `${field.label} must be a valid number`;
        } else {
          data[name] = parsed;
        }
        break;
      }
      case "boolean": {
        data[name] = Boolean(raw);
        break;
      }
      case "select": {
        const opts = (field.meta?.options as readonly SelectOption[] | undefined) ?? [];
        if (typeof raw !== "string" || (opts.length > 0 && !opts.some((o) => o.value === raw))) {
          errors[name] = `${field.label} must be one of the available options`;
        } else {
          data[name] = raw;
        }
        break;
      }
      case "media": {
        const decoded = Schema.decodeUnknownOption(Schema.NullOr(MediaReferenceSchema))(raw);
        if (decoded._tag === "None") {
          errors[name] = `${field.label} must be a valid media asset`;
        } else {
          data[name] = decoded.value;
        }
        break;
      }
      case "relation": {
        if (typeof raw !== "string") {
          errors[name] = `${field.label} must be a valid entry reference`;
        } else {
          data[name] = raw;
        }
        break;
      }
      case "tags": {
        if (Array.isArray(raw)) {
          data[name] = raw.map((item) => String(item).trim()).filter(Boolean);
        } else if (typeof raw === "string") {
          data[name] = raw
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean);
        } else {
          errors[name] = `${field.label} must be a list of tags`;
        }
        break;
      }
      case "json": {
        if (typeof raw === "object" && raw !== null) {
          data[name] = raw;
        } else if (typeof raw === "string") {
          try {
            data[name] = JSON.parse(raw);
          } catch {
            errors[name] = `${field.label} must be valid JSON`;
          }
        } else {
          errors[name] = `${field.label} must be valid JSON`;
        }
        break;
      }
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, data };
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
