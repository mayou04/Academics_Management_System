import { createContext, useState, useMemo, type ReactNode } from "react";

export enum UserRole {
  Student = "Student",
  Instructor = "Instructor",
  AcademicAdvisor = "Academic Advisor",
  Registrar = "Registrar",
}

export interface RoleContextType {
  role: UserRole;
  setRole: (role: UserRole) => void;
}

export const RoleContext = createContext<RoleContextType | undefined>(undefined);

export const RoleProvider = ({ children }: { children: ReactNode }) => {
  const [role, setRoleState] = useState<UserRole>(() => {
    try {
      const storedRole = localStorage.getItem("user_role");
      if (storedRole && Object.values(UserRole).includes(storedRole as UserRole)) {
        return storedRole as UserRole;
      }
    } catch (error) {
      console.error("Failed to parse role from localStorage", error);
    }
    return UserRole.Student; // Default role
  });

  const setRole = (newRole: UserRole) => {
    try {
      localStorage.setItem("user_role", newRole);
    } catch (error) {
      console.error("Failed to save role to localStorage", error);
    }
    setRoleState(newRole);
  };

  const value = useMemo(() => ({ role, setRole }), [role]);

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
};
