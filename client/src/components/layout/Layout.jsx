import { Outlet } from 'react-router-dom';
import { Header } from './Header.jsx';
import { Footer } from './Footer.jsx';

export function Layout() {
  return (
    <div className="app-shell">
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <Header />

      <main id="main" className="container page" tabIndex={-1}>
        <Outlet />
      </main>

      <Footer />
    </div>
  );
}

export default Layout;
