import React, { createContext, useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

import { type User } from "@app-types";
import { ApiResponse } from "@shared/apiResponse";

interface AuthSession {
  user: User;
  // token: string;
}

interface AuthContextType {
  user: User | null;
  // token: string | null;
  login: (userData: User) => void;
  logout: () => void;
  isAuthenticated: boolean;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  // const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    (async () => {
      try {
        const resp = await axios.get<ApiResponse<AuthSession>>("/api/auth/verify", {
          withCredentials: true,
        });

        if (!resp.data.success) {
          setUser(null);
          return;
        }

        if (Array.isArray(resp.data.data)) {
          setUser(resp.data.data[0].user);
          return;
        } else {
          setUser(resp.data.data.user);
        }
      } catch {
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const login = (userData: User) => {
    // localStorage.setItem("sam_session", JSON.stringify({ user: userData, token }));
    setUser(userData);
    // setToken(token);
  };

  const logout = async () => {
    try {
      await axios.post("/api/auth/logout", {}, { withCredentials: true });
    } catch {
      // ignore errors
    }
    setUser(null);
    navigate("/login");
  };

  const isAuthenticated = !!user;

  return (
    <AuthContext.Provider value={{ user, login, logout, isAuthenticated, isLoading }}>{children}</AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
