import React, { createContext, useMemo } from "react";
import { UserRole } from "@shared/user";
import { useAuth } from "@/contexts/AuthContext";

export interface RoleContextType {
  role: UserRole;
}

export const RoleContext = createContext<RoleContextType | undefined>(undefined);

export const useRole = () => {
  const context = React.useContext(RoleContext);
  if (!context) {
    throw new Error("useRole must be used within a RoleProvider");
  }
  return context;
};

export const RoleProvider = ({ children }: { children: React.ReactNode }) => {
  const { user } = useAuth();

  // Derive role from authenticated user, default to Student if not available
  const role = user?.role || UserRole.Student;

  const value = useMemo(() => ({ role }), [role]);

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
};
