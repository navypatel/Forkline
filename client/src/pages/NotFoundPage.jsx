import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui/Primitives.jsx';

export function NotFoundPage() {
  return (
    <EmptyState
      icon="🍽️"
      title="This page is off the menu"
      action={
        <Link to="/" className="btn btn--primary">
          Back to the menu
        </Link>
      }
    >
      The page you were looking for does not exist.
    </EmptyState>
  );
}

export default NotFoundPage;
