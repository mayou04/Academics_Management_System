import express, { type Request, type Response, type Router } from "express";
import { authService } from "@/auth/auth.service";
import { authenticate } from "@/middleware/auth.middleware";
import { ApiResponse } from "@shared/apiResponse";

const authRouter: Router = express.Router();

interface LoginRequestBody {
  credential: string;
}

interface BypassLoginBody {
  email: string;
}

authRouter.post("/login", async (req: Request<object, object, LoginRequestBody>, res: Response) => {
  try {
    const { credential } = req.body;

    if (!credential) {
      return res.status(400).json(ApiResponse.fail("Google credential is required", 400));
    }

    const { user, token } = await authService.loginWithGoogle(credential);

    res.cookie("auth_token", token, {
      httpOnly: true,
      secure: false, // Set to true if using HTTPS
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    return res.status(200).json(ApiResponse.success("Login successful", { user }, 200));
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";

    if (errorMessage.includes("stonybrook.edu")) {
      return res.status(403).json(ApiResponse.fail(errorMessage, 403));
    }

    if (errorMessage.includes("verify")) {
      return res.status(401).json(ApiResponse.fail("Invalid or expired Google token", 401));
    }

    return res.status(500).json(ApiResponse.fail("Login failed", 500));
  }
});

// Bypass endpoint for development
authRouter.post("/bypass", async (req: Request<object, object, BypassLoginBody>, res: Response) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json(ApiResponse.fail("Email is required", 400));
    }

    const { user, token } = await authService.bypassLogin(email);

    // Set JWT in httpOnly cookie (same as /login)
    res.cookie("auth_token", token, {
      httpOnly: true,
      secure: false, // Set to true if using HTTPS
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    return res.status(200).json(ApiResponse.success("Bypass login successful", { user }, 200));
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return res.status(404).json(ApiResponse.fail(errorMessage, 404));
  }
});

authRouter.post("/logout", async (_req: Request, res: Response) => {
  res.clearCookie("auth_token");
  return res.status(200).json(ApiResponse.success("Logout successful", null));
});

authRouter.get("/verify", authenticate, async (_req: Request, res: Response) => {
  return res.status(200).json(ApiResponse.success("Session is valid", { user: _req.user }));
});

export default authRouter;
