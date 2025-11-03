import type { User } from "@app-types";

declare global {
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

export {};
