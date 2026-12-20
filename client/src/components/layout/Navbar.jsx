import { Link, NavLink, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Leaf, LogOut } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { Button } from '../ui';
import { cx } from '../../utils/cx';

const linkClass = ({ isActive }) =>
  cx(
    'rounded-lg px-3 py-2 text-sm font-medium transition',
    isActive ? 'bg-emerald-50 text-emerald-700' : 'text-slate-600 hover:bg-slate-100'
  );

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
    toast.success('Signed out');
  };

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
      <nav
        className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6"
        aria-label="Main"
      >
        <Link to="/" className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <span className="rounded-lg bg-emerald-600 p-1.5 text-white">
            <Leaf className="h-4 w-4" aria-hidden="true" />
          </span>
          PlateRelay
        </Link>

        <div className="flex items-center gap-1">
          {user ? (
            <>
              <NavLink to={user.role === 'donor' ? '/donor' : '/receiver'} className={linkClass}>
                Dashboard
              </NavLink>
              <span className="hidden px-2 text-sm text-slate-500 sm:inline">{user.orgName}</span>
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign out
              </Button>
            </>
          ) : (
            <>
              <NavLink to="/login" className={linkClass}>
                Sign in
              </NavLink>
              <Link
                to="/register"
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-700"
              >
                Get started
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}