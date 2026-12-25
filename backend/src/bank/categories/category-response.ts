import type { Category, CategoryKind } from '../entities/category.entity.js';

/** The public view of a category (snake_case). Never carries the owner fields. */
export interface CategoryResponse {
  id: number;
  name: string;
  kind: CategoryKind;
  archived_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

/**
 * Serializes a {@link Category} into its public view (entities are never returned directly).
 * @param {Category} category - The category.
 * @returns {CategoryResponse} The public view, without any owner field.
 */
export function serializeCategory(category: Category): CategoryResponse {
  return {
    id: category.id,
    name: category.name,
    kind: category.kind,
    archived_at: category.archivedAt,
    created_at: category.createdAt,
    updated_at: category.updatedAt,
  };
}
