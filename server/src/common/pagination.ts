import type { SelectQueryBuilder, ObjectLiteral } from "typeorm";

export interface PaginationParams {
  page: number;
  limit: number;
  offset: number;
}

export interface PaginatedResult<T> {
  items: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasMore: boolean;
  };
}

export function parsePaginationParams(
  query: Record<string, unknown> | undefined,
  defaultLimit = 12,
  maxLimit = 50,
): PaginationParams {
  const rawPage = Number(query?.page);
  const rawLimit = Number(query?.limit);

  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit >= 1
      ? Math.min(Math.floor(rawLimit), maxLimit)
      : defaultLimit;

  return {
    page,
    limit,
    offset: (page - 1) * limit,
  };
}

export function buildPaginationMeta(page: number, limit: number, total: number) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    page,
    limit,
    total,
    totalPages: total === 0 ? 0 : totalPages,
    hasMore: page < totalPages && total > 0,
  };
}

export function paginateArray<T>(
  allItems: T[],
  page: number,
  limit: number,
): PaginatedResult<T> {
  const total = allItems.length;
  const offset = (page - 1) * limit;
  const items = allItems.slice(offset, offset + limit);

  return {
    items,
    meta: buildPaginationMeta(page, limit, total),
  };
}

export async function paginateQueryBuilder<Entity extends ObjectLiteral, Mapped = Entity>(
  qb: SelectQueryBuilder<Entity>,
  page: number,
  limit: number,
  mapItems?: (entities: Entity[]) => Promise<Mapped[]> | Mapped[],
): Promise<PaginatedResult<Mapped>> {
  const offset = (page - 1) * limit;
  const [entities, total] = await qb.skip(offset).take(limit).getManyAndCount();
  const items = mapItems
    ? await mapItems(entities)
    : (entities as unknown as Mapped[]);

  return {
    items,
    meta: buildPaginationMeta(page, limit, total),
  };
}