import express, { type Request, type Response, type Router } from "express";
import { authService } from "@/auth/auth.service";

const authRouter: Router = express.Router();

interface LoginRequestBody {
  credential: string;
}

/**
 * POST /login
 * Authenticates user with Google OAuth credential
 */
authRouter.post("/login", async (req: Request<object, object, LoginRequestBody>, res: Response) => {
  try {
    const { credential } = req.body;

    if (!credential) {
      return res.status(400).json({
        success: false,
        message: "Google credential is required",
      });
    }

    // Verify token and get/create user
    const user = await authService.loginWithGoogle(credential);

    // Optionally: Generate your own JWT token here for subsequent requests
    // const sessionToken = generateJWT(user);
    // res.cookie('session', sessionToken, { httpOnly: true, secure: true });

    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: {
        user,
        token: credential, // Or return your own JWT token
      },
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";

    // Handle specific error cases
    if (errorMessage.includes("stonybrook.edu")) {
      return res.status(403).json({
        success: false,
        message: errorMessage,
      });
    }

    if (errorMessage.includes("verify")) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired Google token",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Login failed",
      error: errorMessage,
    });
  }
});

/**
 * POST /logout (optional)
 * Handles user logout
 */
authRouter.post("/logout", async (_req: Request, res: Response) => {
  try {
    // Clear session cookie if using cookies
    // res.clearCookie('session');

    return res.status(200).json({
      success: true,
      message: "Logout successful",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Logout failed",
    });
  }
});

/**
 * GET /verify (optional)
 * Verifies if current session is valid
 */
authRouter.get("/verify", async (_req: Request, res: Response) => {
  try {
    // Implement session verification logic
    // const token = req.headers.authorization?.replace('Bearer ', '');
    // const user = await verifySessionToken(token);

    return res.status(200).json({
      success: true,
      message: "Session is valid",
      // data: { user },
    });
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid session",
    });
  }
});

export default authRouter;
