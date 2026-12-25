import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository, type FindOptionsWhere } from 'typeorm';
import { categoryHasTransactions, mapCategoryNameClash } from './category-conflicts.js';
import { serializeCategory, type CategoryResponse } from './category-response.js';
import type { CreateCategoryDto } from './dto/create-category.dto.js';
import type { UpdateCategoryDto } from './dto/update-category.dto.js';
import { ownerWhere, type OwnerContext } from '../../core/owner/owner-context.js';
import { ownerNotFound } from '../../core/validation/parse-id.js';
import { ownerColumns } from '../account-fields.js';
import { categoryNotFoundInBody } from '../body-reference-errors.js';
import { Category, type CategoryKind } from '../entities/category.entity.js';
import { Transaction } from '../entities/transaction.entity.js';
import { isMysqlError, MYSQL_ROW_IS_REFERENCED } from '../mysql-errors.js';

/** The columns an existing category can change. */
type CategoryChanges = Partial<Pick<Category, 'name' | 'kind' | 'archivedAt'>>;

/**
 * Category logic (lazy `BankModule`). Every read is scoped with `ownerWhere(owner)`, so an id of
 * another owner or of the other context is simply not found (the uniform 404). Writes to an
 * existing row use `update()`, so a concurrently deleted category is never re-inserted.
 */
@Injectable()
export class CategoryService {
  private readonly categoryRepository: Repository<Category>;
  private readonly transactionRepository: Repository<Transaction>;

  /**
   * @param {Repository<Category>} categoryRepository - The category repository.
   * @param {Repository<Transaction>} transactionRepository - The transaction repository (delete guard).
   */
  constructor(
    @InjectRepository(Category) categoryRepository: Repository<Category>,
    @InjectRepository(Transaction) transactionRepository: Repository<Transaction>,
  ) {
    this.categoryRepository = categoryRepository;
    this.transactionRepository = transactionRepository;
  }

  /**
   * @param {OwnerContext} owner - The resolved owner.
   * @param {boolean} [archived] - Also list archived categories (default `false`).
   * @returns {Promise<CategoryResponse[]>} The owner's categories, sorted by name, then id.
   */
  async list(owner: OwnerContext, archived = false): Promise<CategoryResponse[]> {
    const categories = await this.categoryRepository.find({
      where: { ...this.#ownerScope(owner), ...(archived ? {} : { archivedAt: IsNull() }) },
      order: { name: 'ASC', id: 'ASC' },
    });

    return categories.map(serializeCategory);
  }

  /**
   * @param {OwnerContext} owner - The resolved owner (taken from the route only).
   * @param {CreateCategoryDto} dto - The validated body.
   * @returns {Promise<CategoryResponse>} The new category.
   * @throws {ConflictException} 409 on an active-name clash.
   */
  async create(owner: OwnerContext, dto: CreateCategoryDto): Promise<CategoryResponse> {
    const category = this.categoryRepository.create({
      ...ownerColumns(owner),
      name: dto.name,
      kind: dto.kind,
      archivedAt: null,
    });

    return serializeCategory(await mapCategoryNameClash(() => this.categoryRepository.save(category)));
  }

  /**
   * Edits a category, archived or not.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} id - The category id.
   * @param {UpdateCategoryDto} dto - The validated body.
   * @returns {Promise<CategoryResponse>} The updated category.
   * @throws {NotFoundException} The uniform 404 when not owned by `owner`.
   * @throws {ConflictException} 409 on an active-name clash.
   */
  async update(owner: OwnerContext, id: number, dto: UpdateCategoryDto): Promise<CategoryResponse> {
    const category = await this.#findOwned(owner, id);
    const changes: CategoryChanges = {
      ...(dto.name === undefined ? {} : { name: dto.name }),
      ...(dto.kind === undefined ? {} : { kind: dto.kind }),
    };

    if (Object.keys(changes).length === 0) {
      return serializeCategory(category);
    }

    return this.#change(owner, id, changes);
  }

  /**
   * Archives a category (idempotent).
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} id - The category id.
   * @returns {Promise<CategoryResponse>} The archived category.
   * @throws {NotFoundException} The uniform 404 when not owned by `owner`.
   */
  async archive(owner: OwnerContext, id: number): Promise<CategoryResponse> {
    const category = await this.#findOwned(owner, id);

    if (category.archivedAt) {
      return serializeCategory(category);
    }

    return this.#change(owner, id, { archivedAt: new Date() });
  }

  /**
   * Unarchives a category (idempotent).
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} id - The category id.
   * @returns {Promise<CategoryResponse>} The active category.
   * @throws {NotFoundException} The uniform 404 when not owned by `owner`.
   * @throws {ConflictException} 409 when an active category already has its name.
   */
  async unarchive(owner: OwnerContext, id: number): Promise<CategoryResponse> {
    const category = await this.#findOwned(owner, id);

    if (!category.archivedAt) {
      return serializeCategory(category);
    }

    return this.#change(owner, id, { archivedAt: null });
  }

  /**
   * Hard-deletes a category no transaction references. The FK `ON DELETE RESTRICT` covers the
   * race with a concurrent assignment.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} id - The category id.
   * @returns {Promise<void>}
   * @throws {NotFoundException} The uniform 404 when not owned by `owner`.
   * @throws {ConflictException} 409 when the category has transactions.
   */
  async delete(owner: OwnerContext, id: number): Promise<void> {
    const category = await this.#findOwned(owner, id);

    if (await this.transactionRepository.existsBy({ categoryId: category.id })) {
      throw categoryHasTransactions();
    }

    try {
      await this.categoryRepository.delete({ id: category.id });
    } catch (error) {
      if (isMysqlError(error, MYSQL_ROW_IS_REFERENCED)) {
        throw categoryHasTransactions();
      }

      throw error;
    }
  }

  /**
   * Checks that a category id sent in a transaction body can be assigned: the FK does not check
   * ownership.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} categoryId - The category id sent.
   * @param {number | null} [currentCategoryId] - The category the transaction already has, which
   *   is accepted even when archived.
   * @returns {Promise<CategoryKind>} The category's kind.
   * @throws {UnprocessableEntityException} 422 `CATEGORY_NOT_FOUND` when unknown, of another
   *   owner or context, or archived and not already assigned.
   */
  async assertAssignable(
    owner: OwnerContext,
    categoryId: number,
    currentCategoryId: number | null = null,
  ): Promise<CategoryKind> {
    const category = await this.categoryRepository.findOneBy({ ...this.#ownerScope(owner), id: categoryId });

    if (!category || (category.archivedAt && category.id !== currentCategoryId)) {
      throw categoryNotFoundInBody();
    }

    return category.kind;
  }

  async #findOwned(owner: OwnerContext, id: number): Promise<Category> {
    const category = await this.categoryRepository.findOneBy({ ...this.#ownerScope(owner), id });

    if (!category) {
      throw ownerNotFound();
    }

    return category;
  }

  // Re-reads after the write, so a category deleted meanwhile answers 404.
  async #change(owner: OwnerContext, id: number, changes: CategoryChanges): Promise<CategoryResponse> {
    await mapCategoryNameClash(() => this.categoryRepository.update({ id }, changes));

    return serializeCategory(await this.#findOwned(owner, id));
  }

  #ownerScope(owner: OwnerContext): FindOptionsWhere<Category> {
    return ownerWhere(owner) as FindOptionsWhere<Category>;
  }
}
