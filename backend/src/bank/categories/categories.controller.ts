import { Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, ValidationPipe } from '@nestjs/common';
import type { CategoryResponse } from './category-response.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { ListCategoriesQueryDto } from './dto/list-categories-query.dto.js';
import { UpdateCategoryDto } from './dto/update-category.dto.js';
import { CacheClass } from '../../core/cache/cache-class.js';
import { CachePolicy } from '../../core/cache/cache-policy.decorator.js';
import { CurrentOwner } from '../../core/owner/current-owner.decorator.js';
import { MinOrgRole } from '../../core/owner/min-org-role.decorator.js';
import { OrgRole } from '../../core/owner/org-role.js';
import type { OwnerContext } from '../../core/owner/owner-context.js';
import { OwnerScopedController } from '../../core/owner/owner-scoped.decorator.js';
import { parseId } from '../../core/validation/parse-id.js';
import { StrictBody } from '../../core/validation/strict-validation.pipe.js';
import { BankModuleLoader } from '../bank-module.loader.js';

const QUERY_PIPE = new ValidationPipe({ whitelist: true, transform: true });

/**
 * Category routes, mounted under `bank/…` and `orgs/:orgId/bank/…`. Thin: parses the ids (a
 * malformed id answers the uniform 404, never 400), loads the lazy `BankModule` and delegates to
 * its `CategoryService`. Reads are open to every member and `user-scoped`; writes need `admin`
 * and are `never` cached.
 */
@OwnerScopedController('bank')
export class CategoriesController {
  private readonly loader: BankModuleLoader;

  /**
   * @param {BankModuleLoader} loader - Loads the lazy `BankModule`.
   */
  constructor(loader: BankModuleLoader) {
    this.loader = loader;
  }

  /**
   * `GET <base>/categories.json?archived=false`.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {ListCategoriesQueryDto} query - `archived`.
   * @returns {Promise<CategoryResponse[]>} The categories, sorted by name.
   */
  @Get('categories.json')
  async list(
    @CurrentOwner() owner: OwnerContext,
      @Query(QUERY_PIPE) query: ListCategoriesQueryDto,
  ): Promise<CategoryResponse[]> {
    const { categories } = await this.loader.services();

    return categories.list(owner, query.archived === 'true');
  }

  /**
   * `POST <base>/categories.json`.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {CreateCategoryDto} dto - The category fields.
   * @returns {Promise<CategoryResponse>} The created category.
   */
  @Post('categories.json')
  @MinOrgRole(OrgRole.ADMIN)
  @CachePolicy(CacheClass.Never)
  async create(
    @CurrentOwner() owner: OwnerContext,
      @StrictBody() dto: CreateCategoryDto,
  ): Promise<CategoryResponse> {
    const { categories } = await this.loader.services();

    return categories.create(owner, dto);
  }

  /**
   * `PATCH <base>/categories/:categoryId.json`.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {string} rawCategoryId - The raw `:categoryId`.
   * @param {UpdateCategoryDto} dto - The fields to change.
   * @returns {Promise<CategoryResponse>} The updated category.
   */
  @Patch('categories/:categoryId.json')
  @MinOrgRole(OrgRole.ADMIN)
  @CachePolicy(CacheClass.Never)
  async update(
    @CurrentOwner() owner: OwnerContext,
      @Param('categoryId') rawCategoryId: string,
      @StrictBody() dto: UpdateCategoryDto,
  ): Promise<CategoryResponse> {
    const categoryId = parseId(rawCategoryId);
    const { categories } = await this.loader.services();

    return categories.update(owner, categoryId, dto);
  }

  /**
   * `DELETE <base>/categories/:categoryId.json`. 204 on success.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {string} rawCategoryId - The raw `:categoryId`.
   * @returns {Promise<void>}
   */
  @Delete('categories/:categoryId.json')
  @MinOrgRole(OrgRole.ADMIN)
  @CachePolicy(CacheClass.Never)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentOwner() owner: OwnerContext,
      @Param('categoryId') rawCategoryId: string,
  ): Promise<void> {
    const categoryId = parseId(rawCategoryId);
    const { categories } = await this.loader.services();

    await categories.delete(owner, categoryId);
  }

  /**
   * `POST <base>/categories/:categoryId/archive.json`.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {string} rawCategoryId - The raw `:categoryId`.
   * @returns {Promise<CategoryResponse>} The archived category.
   */
  @Post('categories/:categoryId/archive.json')
  @MinOrgRole(OrgRole.ADMIN)
  @CachePolicy(CacheClass.Never)
  @HttpCode(HttpStatus.OK)
  async archive(
    @CurrentOwner() owner: OwnerContext,
      @Param('categoryId') rawCategoryId: string,
  ): Promise<CategoryResponse> {
    const categoryId = parseId(rawCategoryId);
    const { categories } = await this.loader.services();

    return categories.archive(owner, categoryId);
  }

  /**
   * `POST <base>/categories/:categoryId/unarchive.json`.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {string} rawCategoryId - The raw `:categoryId`.
   * @returns {Promise<CategoryResponse>} The active category.
   */
  @Post('categories/:categoryId/unarchive.json')
  @MinOrgRole(OrgRole.ADMIN)
  @CachePolicy(CacheClass.Never)
  @HttpCode(HttpStatus.OK)
  async unarchive(
    @CurrentOwner() owner: OwnerContext,
      @Param('categoryId') rawCategoryId: string,
  ): Promise<CategoryResponse> {
    const categoryId = parseId(rawCategoryId);
    const { categories } = await this.loader.services();

    return categories.unarchive(owner, categoryId);
  }
}
