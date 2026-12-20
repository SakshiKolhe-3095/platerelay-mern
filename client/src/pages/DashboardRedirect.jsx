import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export default function DashboardRedirect() {
  const { user } = useAuth();
  return <Navigate to={user.role === 'donor' ? '/donor' : '/receiver'} replace />;
}