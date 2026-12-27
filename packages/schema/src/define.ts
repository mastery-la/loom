import type { FieldMap, InferFields, SerializedField } from "./fields.ts";
import { serializeFields } from "./fields.ts";

export type EntryStatus = "draft" | "published" | "archived";

export interface CollectionDefinition<
  TSlug extends string = string,
  TFields extends FieldMap = FieldMap,
> {
  readonly slug: TSlug;
  readonly label: string;
  readonly singularLabel: string;
  readonly description?: string;
  readonly icon?: string;
  readonly titleField: keyof TFields & string;
  readonly slugField?: keyof TFields & string;
  readonly fields: TFields;
}

export interface GlobalDefinition<
  TSlug extends string = string,
  TFields extends FieldMap = FieldMap,
> {
  readonly slug: TSlug;
  readonly label: string;
  readonly description?: string;
  readonly icon?: string;
  readonly fields: TFields;
}

export interface LoomConfig<
  TCollections extends Record<string, CollectionDefinition<any, any>> = Record<
    string,
    CollectionDefinition<any, any>
  >,
  TGlobals extends Record<string, GlobalDefinition<any, any>> = Record<
    string,
    GlobalDefinition<any, any>
  >,
> {
  readonly name: string;
  readonly description?: string;
  readonly collections: TCollections;
  readonly globals: TGlobals;
}

export function defineCollection<
  const TSlug extends string,
  const TFields extends FieldMap,
>(definition: CollectionDefinition<TSlug, TFields>): CollectionDefinition<TSlug, TFields> {
  return definition;
}

export function defineGlobal<
  const TSlug extends string,
  const TFields extends FieldMap,
>(definition: GlobalDefinition<TSlug, TFields>): GlobalDefinition<TSlug, TFields> {
  return definition;
}

export function defineLoomConfig<
  const TCollections extends Record<string, CollectionDefinition<any, any>>,
  const TGlobals extends Record<string, GlobalDefinition<any, any>>,
>(config: LoomConfig<TCollections, TGlobals>): LoomConfig<TCollections, TGlobals> {
  return config;
}

export type InferCollectionData<C> =
  C extends CollectionDefinition<any, infer F> ? InferFields<F> : never;

export type InferGlobalData<G> =
  G extends GlobalDefinition<any, infer F> ? InferFields<F> : never;

export interface CollectionEntry<TData = Record<string, unknown>> {
  readonly id: string;
  readonly collection: string;
  readonly slug: string;
  readonly title: string;
  readonly status: EntryStatus;
  readonly data: TData;
  readonly publishedAt: string | null;
  readonly createdBy: string | null;
  readonly updatedBy: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface EntryRevision<TData = Record<string, unknown>> {
  readonly id: string;
  readonly entryId: string;
  readonly version: number;
  readonly title: string;
  readonly slug: string;
  readonly status: EntryStatus;
  readonly data: TData;
  readonly createdBy: string | null;
  readonly createdAt: string;
}

export interface GlobalRecord<TData = Record<string, unknown>> {
  readonly slug: string;
  readonly data: TData;
  readonly updatedBy: string | null;
  readonly updatedAt: string;
}

export interface MediaAsset {
  readonly id: string;
  readonly r2Key: string;
  readonly cfImageId: string | null;
  readonly filename: string;
  readonly mimeType: string;
  readonly size: number;
  readonly width: number | null;
  readonly height: number | null;
  readonly alt: string;
  readonly folder: string;
  readonly url: string;
  readonly uploadedBy: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ApiKeySummary {
  readonly id: string;
  readonly name: string;
  readonly keyPrefix: string;
  readonly scopes: readonly string[];
  readonly lastUsedAt: string | null;
  readonly expiresAt: string | null;
  readonly createdAt: string;
  readonly revokedAt: string | null;
}

export interface SerializedCollection {
  readonly slug: string;
  readonly label: string;
  readonly singularLabel: string;
  readonly description?: string;
  readonly icon?: string;
  readonly titleField: string;
  readonly slugField?: string;
  readonly fields: SerializedField[];
}

export interface SerializedGlobal {
  readonly slug: string;
  readonly label: string;
  readonly description?: string;
  readonly icon?: string;
  readonly fields: SerializedField[];
}

export interface SerializedLoomConfig {
  readonly name: string;
  readonly description?: string;
  readonly collections: SerializedCollection[];
  readonly globals: SerializedGlobal[];
}

export function serializeLoomConfig(config: LoomConfig): SerializedLoomConfig {
  return {
    name: config.name,
    description: config.description,
    collections: Object.values(config.collections).map((collection) => ({
      slug: collection.slug,
      label: collection.label,
      singularLabel: collection.singularLabel,
      description: collection.description,
      icon: collection.icon,
      titleField: collection.titleField,
      slugField: collection.slugField,
      fields: serializeFields(collection.fields),
    })),
    globals: Object.values(config.globals).map((global) => ({
      slug: global.slug,
      label: global.label,
      description: global.description,
      icon: global.icon,
      fields: serializeFields(global.fields),
    })),
  };
}
