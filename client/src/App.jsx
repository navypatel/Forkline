import { Routes, Route, Navigate, useParams } from 'react-router-dom';
import { CartProvider } from './context/CartContext.jsx';
import { Layout } from './components/layout/Layout.jsx';
import { MenuPage } from './pages/MenuPage.jsx';
import { CartPage } from './pages/CartPage.jsx';
import { CheckoutPage } from './pages/CheckoutPage.jsx';
import { OrderTrackingPage } from './pages/OrderTrackingPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';

/** /track/:orderId is a link shape people type by hand — send it to the real route. */
function TrackRedirect() {
  const { orderId } = useParams();
  return <Navigate to={`/orders/${orderId}`} replace />;
}

/**
 * Route table. The router lives outside this component (in main.jsx) so tests
 * can wrap <App /> in a MemoryRouter and start at any URL.
 */
export function App() {
  return (
    <CartProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<MenuPage />} />
          <Route path="cart" element={<CartPage />} />
          <Route path="checkout" element={<CheckoutPage />} />
          <Route path="orders/:orderId" element={<OrderTrackingPage />} />
          <Route path="track/:orderId" element={<TrackRedirect />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </CartProvider>
  );
}

export default App;
