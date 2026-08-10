import { Link, NavLink } from 'react-router-dom';
import { useCart } from '../../context/CartContext.jsx';
import { formatMinor } from '../../lib/format.js';

export function Header() {
  const { itemCount, subtotalMinor } = useCart();

  return (
    <header className="site-header">
      <div className="container">
        <Link to="/" className="brand" aria-label="Forkline home">
          <span className="brand__mark" aria-hidden="true">
            🍴
          </span>
          Forkline
        </Link>

        <nav className="site-nav" aria-label="Main">
          {/* NavLink sets aria-current="page"; the stylesheet keys off that
              rather than a separate active class. */}
          <NavLink to="/" end className="nav-link">
            Menu
          </NavLink>

          <NavLink to="/cart" className="cart-button">
            <span aria-hidden="true">🛒</span>
            Cart
            {itemCount > 0 ? (
              <>
                <span className="cart-button__badge" aria-hidden="true">
                  {itemCount}
                </span>
                {/* The badge is decorative; this carries the meaning for AT. */}
                <span className="visually-hidden">
                  {itemCount} items, {formatMinor(subtotalMinor)}
                </span>
              </>
            ) : null}
          </NavLink>
        </nav>
      </div>
    </header>
  );
}

export default Header;
