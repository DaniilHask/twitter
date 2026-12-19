import { useCallback, useEffect, useRef, useState } from "react";

export interface PaginatedResponse<T> {
  items?: T[];
  data?: T[];
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
    hasMore?: boolean;
  };
}

interface UseInfiniteScrollOptions<T> {
  fetchPage: (page: number) => Promise<T[] | PaginatedResponse<T>>;
  deps?: unknown[];
  limit?: number;
  enabled?: boolean;
  autoLoad?: boolean;
}

function extractItemsAndHasMore<T>(
  raw: T[] | PaginatedResponse<T>,
  page: number,
  limit: number,
): { list: T[]; hasMore: boolean } {
  if (Array.isArray(raw)) {
    return {
      list: raw,
      hasMore: raw.length >= limit,
    };
  }

  const list = Array.isArray(raw?.items)
    ? raw.items
    : Array.isArray(raw?.data)
      ? raw.data
      : [];

  if (typeof raw?.meta?.hasMore === "boolean") {
    return { list, hasMore: raw.meta.hasMore };
  }

  if (typeof raw?.meta?.totalPages === "number") {
    return { list, hasMore: page < raw.meta.totalPages };
  }

  if (list.length === 0) {
    return { list: [], hasMore: false };
  }

  return { list, hasMore: list.length >= limit };
}

export function useInfiniteScroll<T>({
  fetchPage,
  deps = [],
  limit = 12,
  enabled = true,
  autoLoad = true,
}: UseInfiniteScrollOptions<T>) {
  const [items, setItems] = useState<T[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(enabled);
  const [loadingMore, setLoadingMore] = useState(false);

  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const fetchRef = useRef(fetchPage);
  fetchRef.current = fetchPage;

  const isFetchingRef = useRef(false);
  const requestIdRef = useRef(0);

  const load = useCallback(
    async (targetPage: number, append: boolean, reqId: number) => {
      if (isFetchingRef.current) return;
      isFetchingRef.current = true;

      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }

      try {
        const raw = await fetchRef.current(targetPage);
        if (reqId !== requestIdRef.current) return;

        const { list, hasMore: nextHasMore } = extractItemsAndHasMore(
          raw,
          targetPage,
          limit,
        );

        let appendedCount = 0;

        setItems((prev) => {
          if (!append) return list;

          const seen = new Set(
            prev.map((item: any) => item?.id).filter((id) => id != null),
          );
          const uniqueNext = list.filter((item: any) => {
            const id = item?.id;
            if (id == null) return true;
            if (seen.has(id)) return false;
            seen.add(id);
            return true;
          });
          return [...prev, ...uniqueNext];
        });
        setPage(targetPage);
        setHasMore(nextHasMore);
      } catch {
        if (reqId !== requestIdRef.current) return;
        if (!append) setItems([]);
        setHasMore(false);
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
        isFetchingRef.current = false;
      }
    },
    [limit],
  );

  const reset = useCallback(() => {
    requestIdRef.current += 1;
    isFetchingRef.current = false;
    setItems([]);
    setPage(1);
    setHasMore(false);
    if (!enabled) {
      setLoading(false);
      setLoadingMore(false);
      return;
    }
    load(1, false, requestIdRef.current);
  }, [enabled, load, ...deps]);

  useEffect(() => {
    reset();
  }, [reset]);

  const loadMore = useCallback(() => {
    if (
      !enabled ||
      loading ||
      loadingMore ||
      !hasMore ||
      isFetchingRef.current
    ) {
      return;
    }
    load(page + 1, true, requestIdRef.current);
  }, [enabled, loading, loadingMore, hasMore, page, load]);

  useEffect(() => {
    if (!autoLoad) return;
    const node = sentinelRef.current;
    if (!node || !enabled || loading || !hasMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadMore();
        }
      },
      {
        root: null,
        rootMargin: "300px 0px",
        threshold: 0,
      },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [autoLoad, enabled, loading, hasMore, loadMore]);

  return {
    items,
    setItems,
    page,
    hasMore,
    loading,
    loadingMore,
    sentinelRef,
    reset,
    loadMore,
  };
}
