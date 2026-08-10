import { useState } from 'react';
import { formatMinor } from '../../lib/format.js';
import { QuantityStepper } from '../ui/Primitives.jsx';

const SPICE_LABELS = ['', 'Mild', 'Medium', 'Hot'];

/**
 * One dish on the menu.
 *
 * Two states matter: not yet in the cart (show "Add"), and already in the cart
 * (show a stepper). Swapping the control in place keeps the customer on the
 * menu instead of bouncing them to the cart to change a quantity.
 */
export function MenuItemCard({ item, quantityInCart, onAdd, onIncrement, onDecrement }) {
  const [imageFailed, setImageFailed] = useState(false);
  const isInCart = quantityInCart > 0;
  const isUnavailable = item.isAvailable === false;

  return (
    <article className={`dish-card${isUnavailable ? ' dish-card--unavailable' : ''}`}>
      <div className="dish-card__media">
        {imageFailed ? (
          <div className="dish-card__fallback" aria-hidden="true">
            🍽️
          </div>
        ) : (
          <img
            src={item.imageUrl}
            alt={item.name}
            loading="lazy"
            onError={() => setImageFailed(true)}
          />
        )}

        <div className="dish-card__badges">
          {item.isVegetarian ? <span className="badge badge--veg">Veg</span> : null}
          {item.spiceLevel > 0 ? (
            <span className="badge badge--spicy">{SPICE_LABELS[item.spiceLevel]}</span>
          ) : null}
        </div>

        {isUnavailable ? <div className="sold-out-veil">Sold out</div> : null}
      </div>

      <div className="dish-card__body">
        <h3 className="dish-card__name">{item.name}</h3>
        <p className="dish-card__description">{item.description}</p>

        <div className="dish-card__meta">
          <span>★ {item.rating?.toFixed(1)}</span>
          <span aria-hidden="true">·</span>
          <span>{item.preparationMinutes} min</span>
        </div>

        <div className="dish-card__footer">
          <span className="dish-card__price">{formatMinor(item.priceMinor)}</span>

          {isUnavailable ? (
            <button type="button" className="btn btn--ghost" disabled>
              Unavailable
            </button>
          ) : isInCart ? (
            <QuantityStepper
              value={quantityInCart}
              onIncrement={() => onIncrement(item.id)}
              onDecrement={() => onDecrement(item.id)}
              label={`quantity of ${item.name}`}
            />
          ) : (
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => onAdd(item)}
              aria-label={`Add ${item.name} to cart`}
            >
              Add
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export default MenuItemCard;
