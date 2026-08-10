import { titleCase } from '../../lib/format.js';

/** Search box + category chips + a vegetarian toggle. */
export function MenuFilters({
  search,
  onSearchChange,
  categories,
  activeCategory,
  onCategoryChange,
  vegetarianOnly,
  onVegetarianToggle,
}) {
  return (
    <div className="filters">
      <div className="search-field">
        <span className="search-field__icon" aria-hidden="true">
          🔍
        </span>
        <input
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search dishes, ingredients…"
          aria-label="Search the menu"
        />
      </div>

      <div className="chip-group" role="group" aria-label="Filter by category">
        <button
          type="button"
          className="chip"
          aria-pressed={activeCategory === ''}
          onClick={() => onCategoryChange('')}
        >
          All
        </button>

        {categories.map(({ category, count }) => (
          <button
            key={category}
            type="button"
            className="chip"
            aria-pressed={activeCategory === category}
            onClick={() => onCategoryChange(category)}
          >
            {titleCase(category)} <span aria-hidden="true">({count})</span>
          </button>
        ))}

        <button
          type="button"
          className="chip chip--veg"
          aria-pressed={vegetarianOnly}
          onClick={() => onVegetarianToggle(!vegetarianOnly)}
        >
          🌱 Veg only
        </button>
      </div>
    </div>
  );
}

export default MenuFilters;
