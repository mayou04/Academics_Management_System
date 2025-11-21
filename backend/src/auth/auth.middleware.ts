import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import env from "@/utils/env";
import { getUsers } from "@/users/user.repository";
import { type User } from "@app-types";
import { UserRole } from "@shared/user";
import { ApiResponse } from "@shared/apiResponse";

interface JwtPayload {
  userId: string;
  email: string;
  role: string;
}

/**
 * Authentication middleware
 * Verifies JWT token and attaches user to request
 */
export const authenticate = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = req.cookies["auth_token"];

    if (!token) {
      return res.status(401).json(ApiResponse.fail("Authentication token missing", 401));
    }

    const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;

    const [user] = await getUsers({ email: decoded.email });

    if (!user) {
      return res.status(401).json(ApiResponse.fail("User not found", 401));
    }

    req.user = user as User;
    return next();
  } catch (error) {
    return res.status(401).json(ApiResponse.fail("Invalid or expired token", 401));
  }
};

/**
 * Optional authentication middleware
 * Tries to verify JWT token but doesn't fail if missing/invalid
 * Useful for endpoints that change behavior based on auth but don't require it
 */
export const optionalAuthenticate = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const token = req.cookies["auth_token"];

    if (!token) {
      // No token, continue without user
      return next();
    }

    const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;

    const [user] = await getUsers({ email: decoded.email });

    if (user) {
      req.user = user as User;
    }

    return next();
  } catch (error) {
    // Invalid token, continue without user
    return next();
  }
};

/**
 * Role-based authorization middleware
 * Use after authenticate middleware
 * @param roles - Array of allowed roles
 */
export const requireRole = (...roles: UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json(ApiResponse.fail("Not authenticated", 401));
    }
    const user = req.user as { role: UserRole };
    if (!roles.includes(user.role)) {
      return res.status(403).json(ApiResponse.fail("Insufficient permissions", 403));
    }
    return next();
  };
};
