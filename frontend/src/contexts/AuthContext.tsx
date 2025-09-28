import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";

interface User {
  email: string;
  name: string;
  picture: string;
}

interface AuthSession {
  user: User;
  credential: string;
}

interface AuthContextType {
  user: User | null;
  credential: string | null;
  login: (userData: User, credential: string) => void;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [credential, setCredential] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const storedSession = localStorage.getItem("sam_session");
    if (storedSession) {
      try {
        const parsed: AuthSession = JSON.parse(storedSession);
        setUser(parsed.user);
        setCredential(parsed.credential);
      } catch {
        setUser(null);
        setCredential(null);
      }
    }
  }, []);

  const login = (userData: User, credential: string) => {
    localStorage.setItem("sam_session", JSON.stringify({ user: userData, credential }));
    setUser(userData);
    setCredential(credential);
  };

  const logout = () => {
    localStorage.removeItem("sam_session");
    setUser(null);
    setCredential(null);
    navigate("/login");
  };

  const isAuthenticated = !!user && !!credential;

  return (
    <AuthContext.Provider value={{ user, credential, login, logout, isAuthenticated }}>{children}</AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
