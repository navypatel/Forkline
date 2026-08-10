import { formatMinor } from '../../lib/format.js';
import { QuantityStepper } from '../ui/Primitives.jsx';

/** One editable row in the cart. */
export function CartLine({ line, onIncrement, onDecrement, onRemove }) {
  return (
    <div className="cart-line">
      <img
        className="cart-line__thumb"
        src={line.imageUrl}
        alt=""
        loading="lazy"
        onError={(event) => {
          event.currentTarget.style.visibility = 'hidden';
        }}
      />

      <div>
        <div className="cart-line__name">{line.name}</div>
        <div className="cart-line__unit">{formatMinor(line.priceMinor)} each</div>
      </div>

      <div className="cart-line__right">
        <QuantityStepper
          value={line.quantity}
          onIncrement={() => onIncrement(line.id)}
          onDecrement={() => onDecrement(line.id)}
          label={`quantity of ${line.name}`}
        />
        <span className="cart-line__total">{formatMinor(line.priceMinor * line.quantity)}</span>
        <button
          type="button"
          className="link-button"
          onClick={() => onRemove(line.id)}
          aria-label={`Remove ${line.name} from cart`}
        >
          Remove
        </button>
      </div>
    </div>
  );
}

export default CartLine;
