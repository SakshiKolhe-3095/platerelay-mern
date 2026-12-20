import { Link } from 'react-router-dom';
import { SearchX } from 'lucide-react';
import { EmptyState } from '../components/ui';

export default function NotFound() {
  return (
    <EmptyState
      icon={SearchX}
      title="Page not found"
      text="The page you are looking for does not exist or has moved."
      action={
        <Link to="/" className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700">
          Back to home
        </Link>
      }
    />
  );
}