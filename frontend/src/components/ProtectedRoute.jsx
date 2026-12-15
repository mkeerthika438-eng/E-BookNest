import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children, adminOnly = false, staffOnly = false, allowedRoles = null }) {
  const { user, loading, isAdmin, isStaff } = useAuth();

  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;

  const fallbackHome = isAdmin ? '/admin' : isStaff ? '/librarian' : '/dashboard';

  if (adminOnly && !isAdmin) return <Navigate to={fallbackHome} replace />;
  if (staffOnly && !isStaff) return <Navigate to={fallbackHome} replace />;

  if (allowedRoles && Array.isArray(allowedRoles)) {
    const normalized = new Set(allowedRoles);
    if (normalized.has('super_admin')) normalized.add('admin');
    if (normalized.has('admin')) normalized.add('super_admin');
    if (!normalized.has(user.role)) return <Navigate to={fallbackHome} replace />;
  }

  return children;
}
