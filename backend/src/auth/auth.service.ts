import { OAuth2Client } from "google-auth-library";
import env from "@/utils/env";
import { createUser, getUsers } from "@/users/user.repository";
import { UserRole } from "@shared/user";
import type { BaseUser } from "@app-types";
import jwt from "jsonwebtoken";
const client = new OAuth2Client({ clientId: env.GOOGLE_CLIENT_ID });

interface GoogleTokenPayload {
  email: string;
  name: string;
  picture: string;
  email_verified: boolean;
  sub: string;
}

type LoginPayload = {
  user: BaseUser;
  token: string;
};
export class AuthService {
  async verifyGoogleToken(token: string): Promise<GoogleTokenPayload> {
    try {
      const ticket = await client.verifyIdToken({
        idToken: token,
        audience: env.GOOGLE_CLIENT_ID,
      });

      const payload = ticket.getPayload();

      if (!payload || !payload.email) {
        throw new Error("Invalid token payload");
      }

      return {
        email: payload.email,
        name: payload.name || "",
        picture: payload.picture || "",
        email_verified: payload.email_verified || false,
        sub: payload.sub,
      };
    } catch (error) {
      throw new Error("Failed to verify Google token");
    }
  }

  validateSBUEmail(email: string): boolean {
    return email.endsWith("@stonybrook.edu");
  }

  generateToken(user: BaseUser): string {
    let userId = "";
    if ("id" in user && typeof (user as unknown as { id: string }).id === "string") {
      userId = (user as { id: string }).id;
    }
    return jwt.sign({ userId, email: user.email, role: user.role }, env.JWT_SECRET, { expiresIn: "7d" });
  }

  async loginWithGoogle(credential: string): Promise<LoginPayload> {
    const googleUser = await this.verifyGoogleToken(credential);

    if (!this.validateSBUEmail(googleUser.email)) {
      throw new Error("Only stonybrook.edu accounts are allowed");
    }

    let [user] = await getUsers({ email: googleUser.email });

    if (!user) {
      const created = await createUser({
        email: googleUser.email,
        name: googleUser.name,
        picture: googleUser.picture,
        role: UserRole.Student,
      });
      user = {
        id: created._id,
        SBU_ID: created.SBU_ID,
        name: created.name,
        email: created.email,
        picture: created.picture,
        role: created.role,
      };
    }

    const token = this.generateToken(user);

    return { user, token };
  }

  // Bypass method for development
  async bypassLogin(email: string): Promise<LoginPayload> {
    const [user] = await getUsers({ email });

    if (!user) {
      throw new Error("User not found");
    }

    const token = this.generateToken(user);

    return { user, token };
  }
}

export const authService = new AuthService();
