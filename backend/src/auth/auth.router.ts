import express, { type Request, type Response, type Router } from "express";
import { authService } from "@/auth/auth.service";
import { ApiResponse } from "@app-types";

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

    const user = await authService.loginWithGoogle(credential);

    return res.status(200).json(ApiResponse.success("Login successful", { user, token: credential }, 200));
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

    const user = await authService.bypassLogin(email);

    return res
      .status(200)
      .json(ApiResponse.success("Bypass login successful", { user, token: `bypass-${user._id}` }, 200));
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return res.status(404).json(ApiResponse.fail(errorMessage, 404));
  }
});

authRouter.post("/logout", async (_req: Request, res: Response) => {
  return res.status(200).json(ApiResponse.success("Logout successful", null));
});

authRouter.get("/verify", async (_req: Request, res: Response) => {
  return res.status(200).json(ApiResponse.success("Session is valid", null));
});

export default authRouter;
