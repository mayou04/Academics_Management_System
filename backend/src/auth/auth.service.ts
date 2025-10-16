import { OAuth2Client } from "google-auth-library";
import type { BaseUser } from "@/users/user.types";
import { createUser, getUsers } from "@/users/user.repository";
import env from "@/utils/env";

const client = new OAuth2Client({ clientId: env.GOOGLE_CLIENT_ID });

interface GoogleTokenPayload {
  email: string;
  name: string;
  picture: string;
  email_verified: boolean;
  sub: string;
}

export class AuthService {
  /**
   * Verifies Google JWT token and extracts user information
   */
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

  /**
   * Validates that the email is from stonybrook.edu domain
   */
  validateSBUEmail(email: string): boolean {
    return email.endsWith("@stonybrook.edu");
  }

  /**
   * Main login method - verifies token and creates/retrieves user session
   */
  async loginWithGoogle(credential: string): Promise<BaseUser> {
    // Verify the Google token
    const googleUser = await this.verifyGoogleToken(credential);

    // Validate SBU email
    if (!this.validateSBUEmail(googleUser.email)) {
      throw new Error("Only stonybrook.edu accounts are allowed");
    }

    let [user] = await getUsers({ email: googleUser.email });

    // TODO: should this be removed? bc you must have an entry in the db to login
    if (!user) {
      user = await createUser({
        email: googleUser.email,
        name: googleUser.name,
        picture: googleUser.picture,
      });
    }

    return user;
  }
}

export const authService = new AuthService();
