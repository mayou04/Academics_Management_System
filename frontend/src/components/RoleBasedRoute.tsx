import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { UserRole } from "@shared/user";

interface RoleBasedRouteProps {
  allowedRoles: UserRole[];
}

const RoleBasedRoute = ({ allowedRoles }: RoleBasedRouteProps) => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen w-full">
        <span className="animate-spin rounded-full border-4 border-gray-300 border-t-primary h-8 w-8 inline-block" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Check if user's role is in the allowed roles list
  if (!allowedRoles.includes(user.role as UserRole)) {
    // Redirect to home/profile if user doesn't have permission
    return <Navigate to="/profile" replace />;
  }

  return <Outlet />;
};

export default RoleBasedRoute;
