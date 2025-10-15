import { z } from "zod";
import { StatusCodes } from "http-status-codes";
import { ServiceResponse } from "@/utils/serviceResponse";
import { logger } from "@/utils/requestLogger";
import {
  getAllUsers,
  getUserById,
  getUserBySbuId,
  getUserByEmail,
  createUser,
  updateUser as repoUpdateUser,
  deleteUser as repoDeleteUser,
  searchUsers as repoSearchUsers,
} from "@/users/user.repository";
import { type User } from "@/users/user.types";

export const requestSchemas = {
  create: z.object({
    body: z.object({
      name: z.string(),
      email: z.string().email(),
      role: z.string(),
    }),
  }),
  update: z.object({
    params: z.object({ id: z.string() }),
    body: z
      .object({
        name: z.string(),
        email: z.string().email(),
        role: z.string(),
      })
      .partial(),
  }),
  get: z.object({
    params: z.object({ id: z.string() }),
  }),
  getByEmail: z.object({
    query: z.object({ email: z.string().email() }),
  }),
  delete: z.object({
    params: z.object({ id: z.string() }),
  }),
  search: z.object({
    query: z.object({
      name: z.string().optional(),
      major: z.string().optional(),
      gradTerm: z.string().optional(),
    }),
  }),
  session: z.object({
    headers: z.object({
      authorization: z.string(),
    }),
  }),
};

export async function searchUsers(
  searchType?: string,
  searchValue?: string,
  major?: string,
  gradTerm?: string,
): Promise<ServiceResponse<User[] | null>> {
  try {
    const users = await repoSearchUsers(searchType, searchValue, major, gradTerm);
    if (!users || users.length === 0) {
      return ServiceResponse.success<User[]>("No matching students found.", []);
    }
    return ServiceResponse.success<User[]>("Students found", users);
  } catch (ex) {
    const errorMessage = `Error searching for students: ${(ex as Error).message}`;
    logger.error({ err: ex as Error }, errorMessage);
    return ServiceResponse.failure(
      "An error occurred while searching for students.",
      null,
      StatusCodes.INTERNAL_SERVER_ERROR,
    );
  }
}

export async function addUser(data: {
  name: string;
  email: string;
  role: string;
}): Promise<ServiceResponse<User | null>> {
  try {
    // Generate a random SBU_ID (9 digits starting with 1)
    const randomSbuId = 100000000 + Math.floor(Math.random() * 900000000);

    const newUser = await createUser({
      ...data,
      SBU_ID: randomSbuId,
    });
    return ServiceResponse.success<User>("User created", newUser, StatusCodes.CREATED);
  } catch (ex) {
    const errorMessage = `Error creating user: ${(ex as Error).message}`;
    logger.error({ err: ex as Error }, errorMessage);
    return ServiceResponse.failure("An error occurred while creating user.", null, StatusCodes.INTERNAL_SERVER_ERROR);
  }
}

// ... (rest of the file remains the same)
// Update an existing user
export async function updateUser(id: string, data: Partial<User>): Promise<ServiceResponse<User | null>> {
  try {
    const updatedUser = await repoUpdateUser(id, data);
    if (!updatedUser) {
      return ServiceResponse.failure("User not found to update.", null, StatusCodes.NOT_FOUND);
    }
    return ServiceResponse.success<User>("User updated", updatedUser);
  } catch (ex) {
    const errorMessage = `Error updating user with id ${id}: ${(ex as Error).message}`;
    logger.error({ err: ex as Error }, errorMessage);
    return ServiceResponse.failure("An error occurred while updating user.", null, StatusCodes.INTERNAL_SERVER_ERROR);
  }
}

// Delete a user by ID
export async function deleteUser(id: string): Promise<ServiceResponse<{ deleted: boolean }>> {
  try {
    const deleted = await repoDeleteUser(id);
    if (!deleted) {
      return ServiceResponse.failure("User not found", { deleted: false }, StatusCodes.NOT_FOUND);
    }
    return ServiceResponse.success<{ deleted: boolean }>("User deleted", { deleted: true });
  } catch (ex) {
    const errorMessage = `Error deleting user with id ${id}: ${(ex as Error).message}`;
    logger.error({ err: ex as Error }, errorMessage);
    return ServiceResponse.failure(
      "An error occurred while deleting user.",
      { deleted: false },
      StatusCodes.INTERNAL_SERVER_ERROR,
    );
  }
}

// Retrieves a single user by their ID
export async function findById(id: string): Promise<ServiceResponse<User | null>> {
  try {
    // Check if ID is numeric (SBU_ID) or MongoDB ObjectID
    const numericId = parseInt(id);
    let user;

    if (!isNaN(numericId) && numericId >= 100000000) {
      // Looks like an SBU_ID (9 digits starting with 1)
      user = await getUserBySbuId(numericId);
    } else {
      // Treat as MongoDB ObjectID
      user = await getUserById(id);
    }

    if (!user) {
      return ServiceResponse.failure("User not found", null, StatusCodes.NOT_FOUND);
    }
    return ServiceResponse.success<User>("User found", user);
  } catch (ex) {
    const errorMessage = `Error finding user with id ${id}: ${(ex as Error).message}`;
    logger.error({ err: ex as Error }, errorMessage);
    return ServiceResponse.failure("An error occurred while finding user.", null, StatusCodes.INTERNAL_SERVER_ERROR);
  }
}

// Retrieves a single user by their email
export async function findByEmail(email: string): Promise<ServiceResponse<User | null>> {
  try {
    const user = await getUserByEmail(email);
    if (!user) {
      return ServiceResponse.failure("User not found", null, StatusCodes.NOT_FOUND);
    }
    return ServiceResponse.success<User>("User found", user);
  } catch (ex) {
    const errorMessage = `Error finding user with email ${email}: ${(ex as Error).message}`;
    logger.error({ err: ex as Error }, errorMessage);
    return ServiceResponse.failure("An error occurred while finding user.", null, StatusCodes.INTERNAL_SERVER_ERROR);
  }
}

// Retrieves all users from the database
export async function findAll(): Promise<ServiceResponse<User[] | null>> {
  try {
    const allUsers = await getAllUsers();
    if (!allUsers || allUsers.length === 0) {
      return ServiceResponse.success<User[]>("No users found.", []);
    }
    return ServiceResponse.success<User[]>("Users found", allUsers);
  } catch (ex) {
    const errorMessage = `Error finding all users: ${(ex as Error).message}`;
    logger.error({ err: ex as Error }, errorMessage);
    return ServiceResponse.failure(
      "An error occurred while retrieving users.",
      null,
      StatusCodes.INTERNAL_SERVER_ERROR,
    );
  }
}

// Get or create user session from Google OAuth token
export async function getOrCreateSession(token: string): Promise<ServiceResponse<User | null>> {
  try {
    // Decode the JWT token from Google
    // Note: In production, you should verify the token signature with Google's public keys
    const base64Payload = token.split(".")[1];
    const payload = JSON.parse(Buffer.from(base64Payload, "base64").toString());

    const email = payload.email;
    const name = payload.name;

    if (!email) {
      return ServiceResponse.failure("Invalid token: missing email", null, StatusCodes.BAD_REQUEST);
    }

    // Return minimal user data from token without database lookup
    // The actual user account must be imported via the import system
    const tokenUser: User = {
      id: "", // No database ID until imported
      SBU_ID: 0, // No SBU_ID until imported
      name: name || email.split("@")[0],
      email,
      role: "Student", // Default assumption
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    logger.info(`Session created for email: ${email} (not yet imported)`);
    return ServiceResponse.success<User>("Session retrieved", tokenUser);
  } catch (ex) {
    const errorMessage = `Error processing session: ${(ex as Error).message}`;
    logger.error({ err: ex as Error }, errorMessage);
    return ServiceResponse.failure(
      "An error occurred while processing session.",
      null,
      StatusCodes.INTERNAL_SERVER_ERROR,
    );
  }
}
