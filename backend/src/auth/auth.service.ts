import { OAuth2Client } from "google-auth-library";
import env from "@/utils/env";
import { createUser, getUsers } from "@/users/user.repository";
import type { BaseUser } from "@app-types";

const client = new OAuth2Client({ clientId: env.GOOGLE_CLIENT_ID });

interface GoogleTokenPayload {
  email: string;
  name: string;
  picture: string;
  email_verified: boolean;
  sub: string;
}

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

  async loginWithGoogle(credential: string): Promise<BaseUser> {
    const googleUser = await this.verifyGoogleToken(credential);

    if (!this.validateSBUEmail(googleUser.email)) {
      throw new Error("Only stonybrook.edu accounts are allowed");
    }

    let [user] = await getUsers({ email: googleUser.email });

    if (!user) {
      user = await createUser({
        email: googleUser.email,
        name: googleUser.name,
        picture: googleUser.picture,
      });
    }

    return user;
  }

  // Bypass method for development
  async bypassLogin(email: string): Promise<BaseUser> {
    const [user] = await getUsers({ email });

    if (!user) {
      throw new Error("User not found");
    }

    return user;
  }
}

export const authService = new AuthService();
