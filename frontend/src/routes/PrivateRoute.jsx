import { Navigate, useLocation } from 'react-router-dom'
import useAuthStore from '../store/authStore'

export default function PrivateRoute({ children, role }) {
  const { isAuthenticated, user } = useAuthStore()
  const location = useLocation()

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }
  if (role && user?.role !== role) return <Navigate to="/dashboard" replace />
  return children
}
