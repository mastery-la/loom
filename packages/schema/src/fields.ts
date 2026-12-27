import { Predicate, Schema } from "effect";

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

export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | ReadonlyArray<JsonValue> | JsonObject;
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

export type FieldValue =
  | string
  | number
  | boolean
  | null
  | ReadonlyArray<string>
  | MediaReference
  | JsonObject;

export type EntryData = Record<string, FieldValue | undefined>;

export interface SelectOption<V extends string = string> {
  readonly label: string;
  readonly value: V;
}

export interface FieldMeta {
  readonly maxLength?: number;
  readonly rows?: number;
  readonly from?: string;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly options?: ReadonlyArray<SelectOption>;
  readonly accept?: string;
  readonly collection?: string;
}

export interface BaseFieldOptions {
  readonly label: string;
  readonly description?: string;
  readonly placeholder?: string;
  readonly required?: boolean;
}

export interface FieldDefinition<
  TValue extends FieldValue = FieldValue,
  TKind extends FieldKind = FieldKind,
  TRequired extends boolean = boolean,
> {
  readonly kind: TKind;
  readonly label: string;
  readonly description?: string;
  readonly placeholder?: string;
  readonly required?: TRequired;
  readonly defaultValue?: TValue;
  readonly meta?: FieldMeta;
  readonly _type?: TValue;
}

export type AnyFieldDefinition = FieldDefinition<FieldValue, FieldKind, boolean>;
export type FieldMap = Record<string, FieldDefinition<FieldValue, FieldKind, boolean>>;

type InferFieldValue<F> = F extends FieldDefinition<infer V, FieldKind, boolean> ? V : never;
type IsRequiredField<F> = F extends FieldDefinition<FieldValue, FieldKind, true> ? true : false;

export type InferFields<F extends FieldMap> = {
  [K in keyof F as IsRequiredField<F[K]> extends true ? K : never]: InferFieldValue<F[K]>;
} & {
  [K in keyof F as IsRequiredField<F[K]> extends true ? never : K]?: InferFieldValue<F[K]>;
};

export const f = {
  text<const R extends boolean = false>(
    options: BaseFieldOptions & {
      readonly required?: R;
      readonly maxLength?: number;
      readonly defaultValue?: string;
    },
  ): FieldDefinition<string, "text", R> {
    return {
      kind: "text",
      label: options.label,
      description: options.description,
      placeholder: options.placeholder,
      required: options.required,
      defaultValue: options.defaultValue,
      meta: options.maxLength !== undefined ? { maxLength: options.maxLength } : undefined,
    };
  },

  textarea<const R extends boolean = false>(
    options: BaseFieldOptions & {
      readonly required?: R;
      readonly rows?: number;
      readonly defaultValue?: string;
    },
  ): FieldDefinition<string, "textarea", R> {
    return {
      kind: "textarea",
      label: options.label,
      description: options.description,
      placeholder: options.placeholder,
      required: options.required,
      defaultValue: options.defaultValue,
      meta: { rows: options.rows ?? 3 },
    };
  },

  richText<const R extends boolean = false>(
    options: BaseFieldOptions & {
      readonly required?: R;
      readonly defaultValue?: string;
    },
  ): FieldDefinition<string, "richText", R> {
    return {
      kind: "richText",
      label: options.label,
      description: options.description,
      placeholder: options.placeholder,
      required: options.required,
      defaultValue: options.defaultValue,
    };
  },

  slug<const R extends boolean = true>(
    options: BaseFieldOptions & {
      readonly required?: R;
      readonly from?: string;
    },
  ): FieldDefinition<string, "slug", R> {
    return {
      kind: "slug",
      label: options.label,
      description: options.description,
      placeholder: options.placeholder ?? "my-entry-slug",
      required: options.required,
      meta: { from: options.from ?? "title" },
    };
  },

  number<const R extends boolean = false>(
    options: BaseFieldOptions & {
      readonly required?: R;
      readonly min?: number;
      readonly max?: number;
      readonly step?: number;
      readonly defaultValue?: number;
    },
  ): FieldDefinition<number, "number", R> {
    return {
      kind: "number",
      label: options.label,
      description: options.description,
      placeholder: options.placeholder,
      required: options.required,
      defaultValue: options.defaultValue,
      meta: { min: options.min, max: options.max, step: options.step },
    };
  },

  boolean(
    options: BaseFieldOptions & { readonly defaultValue?: boolean },
  ): FieldDefinition<boolean, "boolean", false> {
    return {
      kind: "boolean",
      label: options.label,
      description: options.description,
      required: false,
      defaultValue: options.defaultValue ?? false,
    };
  },

  date<const R extends boolean = false>(
    options: BaseFieldOptions & {
      readonly required?: R;
      readonly defaultValue?: string;
    },
  ): FieldDefinition<string, "date", R> {
    return {
      kind: "date",
      label: options.label,
      description: options.description,
      placeholder: options.placeholder,
      required: options.required,
      defaultValue: options.defaultValue,
    };
  },

  select<const O extends ReadonlyArray<SelectOption>, const R extends boolean = false>(
    options: BaseFieldOptions & {
      readonly required?: R;
      readonly options: O;
      readonly defaultValue?: O[number]["value"];
    },
  ): FieldDefinition<O[number]["value"], "select", R> {
    return {
      kind: "select",
      label: options.label,
      description: options.description,
      placeholder: options.placeholder,
      required: options.required,
      defaultValue: options.defaultValue,
      meta: { options: options.options },
    };
  },

  media<const R extends boolean = false>(
    options: BaseFieldOptions & {
      readonly required?: R;
      readonly accept?: string;
    },
  ): FieldDefinition<MediaReference | null, "media", R> {
    return {
      kind: "media",
      label: options.label,
      description: options.description,
      required: options.required,
      defaultValue: null,
      meta: { accept: options.accept ?? "image/*" },
    };
  },

  relation<const R extends boolean = false>(
    options: BaseFieldOptions & {
      readonly required?: R;
      readonly collection: string;
    },
  ): FieldDefinition<string | null, "relation", R> {
    return {
      kind: "relation",
      label: options.label,
      description: options.description,
      required: options.required,
      defaultValue: null,
      meta: { collection: options.collection },
    };
  },

  tags(
    options: BaseFieldOptions & { readonly defaultValue?: ReadonlyArray<string> },
  ): FieldDefinition<ReadonlyArray<string>, "tags", false> {
    return {
      kind: "tags",
      label: options.label,
      description: options.description,
      placeholder: options.placeholder ?? "design, editorial, launch",
      required: false,
      defaultValue: options.defaultValue ?? [],
    };
  },

  json<const R extends boolean = false>(
    options: BaseFieldOptions & {
      readonly required?: R;
      readonly defaultValue?: JsonObject;
    },
  ): FieldDefinition<JsonObject, "json", R> {
    return {
      kind: "json",
      label: options.label,
      description: options.description,
      required: options.required,
      defaultValue: options.defaultValue,
    };
  },
};

export const MediaReferenceSchema = Schema.Struct({
  id: Schema.String,
  url: Schema.String,
  alt: Schema.optional(Schema.String),
  width: Schema.optional(Schema.NullOr(Schema.Number)),
  height: Schema.optional(Schema.NullOr(Schema.Number)),
  mimeType: Schema.optional(Schema.String),
});

export function isMediaReference(value: unknown): value is MediaReference {
  const decoded = Schema.decodeUnknownOption(MediaReferenceSchema)(value);
  return decoded._tag === "Some";
}

function isJsonValue(value: unknown): value is JsonValue {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return true;
  }
  if (Array.isArray(value)) {
    return value.every(isJsonValue);
  }
  if (Predicate.isObject(value)) {
    return Object.values(value).every(isJsonValue);
  }
  return false;
}

export function isJsonObject(value: unknown): value is JsonObject {
  if (!Predicate.isObject(value) || Array.isArray(value)) {
    return false;
  }
  return Object.values(value).every(isJsonValue);
}

export interface SerializedField {
  readonly name: string;
  readonly kind: FieldKind;
  readonly label: string;
  readonly description?: string;
  readonly placeholder?: string;
  readonly required: boolean;
  readonly defaultValue?: FieldValue;
  readonly meta?: FieldMeta;
}

export function serializeFields(fields: FieldMap): Array<SerializedField> {
  return Object.entries(fields).map(([name, field]) => ({
    name,
    kind: field.kind,
    label: field.label,
    description: field.description,
    placeholder: field.placeholder,
    required: field.required === true || (field.kind === "slug" && field.required !== false),
    defaultValue: field.defaultValue,
    meta: field.meta,
  }));
}

export function validateFieldData(
  fields: FieldMap,
  input: object,
  options?: { readonly partial?: boolean },
):
  | { readonly ok: true; readonly data: EntryData }
  | { readonly ok: false; readonly errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const data: EntryData = {};
  const values = new Map<string, unknown>(Object.entries(input));

  for (const [name, field] of Object.entries(fields)) {
    const raw = values.get(name);
    const isEmpty =
      raw === undefined || raw === null || (typeof raw === "string" && raw.trim() === "");
    const isRequired =
      field.required === true || (field.kind === "slug" && field.required !== false);

    if (isEmpty) {
      if (isRequired && !options?.partial) {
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
          const maxLen = field.meta?.maxLength;
          if (maxLen !== undefined && raw.length > maxLen) {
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
        const opts = field.meta?.options ?? [];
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
        if (isJsonObject(raw)) {
          data[name] = raw;
        } else if (typeof raw === "string") {
          try {
            const parsed: unknown = JSON.parse(raw);
            if (isJsonObject(parsed)) {
              data[name] = parsed;
            } else {
              errors[name] = `${field.label} must be a JSON object`;
            }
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
    .replaceAll(/['"]/g, "")
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-+|-+$/g, "");
}
