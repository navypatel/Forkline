import { useCallback, useEffect, useRef, useState } from 'react';
import { menuApi } from '../lib/api.js';

/**
 * Loads the menu for the current filters.
 *
 * Requests are debounced (search typing) and aborted when the filters change,
 * so a slow earlier response can never overwrite a newer one.
 */
export function useMenu({ category, search, vegetarian } = {}) {
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);

  const abortRef = useRef(null);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    abortRef.current?.abort();
    abortRef.current = controller;

    // Debounce only the free-text search; filter chips should feel instant.
    const delay = search ? 300 : 0;

    const timer = setTimeout(async () => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await menuApi.list(
          {
            category: category || undefined,
            search: search || undefined,
            vegetarian: vegetarian ? 'true' : undefined,
            limit: 100,
          },
          { signal: controller.signal }
        );
        setItems(response.data);
      } catch (requestError) {
        if (requestError.name === 'AbortError') return;
        setError(requestError);
        setItems([]);
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }, delay);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [category, search, vegetarian, reloadToken]);

  return { items, isLoading, error, reload };
}

/** Category chips for the filter bar. Failure here is non-fatal — just hide them. */
export function useCategories() {
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    const controller = new AbortController();

    menuApi
      .categories({ signal: controller.signal })
      .then((response) => setCategories(response.data))
      .catch(() => setCategories([]));

    return () => controller.abort();
  }, []);

  return categories;
}

export default useMenu;
