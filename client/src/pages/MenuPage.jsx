import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMenu, useCategories } from '../hooks/useMenu.js';
import { useCart } from '../context/CartContext.jsx';
import { MenuItemCard } from '../components/menu/MenuItemCard.jsx';
import { MenuFilters } from '../components/menu/MenuFilters.jsx';
import { Alert, EmptyState, SkeletonGrid } from '../components/ui/Primitives.jsx';
import { formatMinor } from '../lib/format.js';

/** Menu browsing — the app's landing page. */
export function MenuPage() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [vegetarianOnly, setVegetarianOnly] = useState(false);
  const [toast, setToast] = useState(null);

  const { items, isLoading, error, reload } = useMenu({ category, search, vegetarian: vegetarianOnly });
  const categories = useCategories();
  const { addItem, increment, decrement, quantityOf, itemCount, subtotalMinor } = useCart();

  // Auto-dismiss the add-to-cart confirmation.
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleAdd = (item) => {
    addItem(item);
    setToast(`${item.name} added to cart`);
  };

  return (
    <>
      <section className="hero">
        <div className="hero__content">
          <span className="hero__eyebrow">🛵 Delivering now</span>
          <h1 className="hero__title">
            Real food, <em>really</em> fast.
          </h1>
          <p className="hero__subtitle">
            Browse the kitchen, build your order, and watch it move from the pan to your door —
            live, step by step.
          </p>
        </div>
      </section>

      <MenuFilters
        search={search}
        onSearchChange={setSearch}
        categories={categories}
        activeCategory={category}
        onCategoryChange={setCategory}
        vegetarianOnly={vegetarianOnly}
        onVegetarianToggle={setVegetarianOnly}
      />

      {error ? (
        <Alert variant="error" title="Could not load the menu">
          {error.message}{' '}
          <button type="button" className="link-button" onClick={reload}>
            Try again
          </button>
        </Alert>
      ) : null}

      {isLoading ? (
        <SkeletonGrid count={8} />
      ) : items.length === 0 && !error ? (
        <EmptyState
          icon="🔎"
          title="Nothing matches those filters"
          action={
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                setSearch('');
                setCategory('');
                setVegetarianOnly(false);
              }}
            >
              Clear filters
            </button>
          }
        >
          Try a different search term or category.
        </EmptyState>
      ) : (
        <div className="menu-grid">
          {items.map((item) => (
            <MenuItemCard
              key={item.id}
              item={item}
              quantityInCart={quantityOf(item.id)}
              onAdd={handleAdd}
              onIncrement={increment}
              onDecrement={decrement}
            />
          ))}
        </div>
      )}

      {toast ? (
        <div className="toast" role="status">
          <span aria-hidden="true">✅</span>
          {toast}
          <Link to="/cart" className="link-button" style={{ color: 'var(--ember-200)' }}>
            View cart ({formatMinor(subtotalMinor)}, {itemCount})
          </Link>
        </div>
      ) : null}
    </>
  );
}

export default MenuPage;
