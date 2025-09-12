import { z } from "zod";
import { StatusCodes } from "http-status-codes";
import { User } from "@/common/models/user";
import { commonValidations } from "@/common/utils/commonValidation";
import { ServiceResponse } from "@/common/models/serviceResponse";
import { multiLogger } from "@/common/middleware/requestLogger";

const users: User[] = [
  {
    id: 1,
    name: "Alice",
    email: "alice@example.com",
    age: 42,
    createdAt: new Date(),
    updatedAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000), // 5 days later
  },
  {
    id: 2,
    name: "Robert",
    email: "Robert@example.com",
    age: 21,
    createdAt: new Date(),
    updatedAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000), // 5 days later
  },
];

export const requestSchemas = {
  // Input Validation for 'POST /users' endpoint
  create: z.object({
    body: z.object({
      name: z.string(),
      email: z.string().email(),
      age: z.number(),
    }),
  }),

  // Input Validation for 'DELETE /users/:id' endpoint
  delete: z.object({
    params: z.object({ id: commonValidations.id }),
  }),

  // Input Validation for 'GET users/:id' endpoint
  get: z.object({
    params: z.object({ id: commonValidations.id }),
  })
}

// Add a new user
export async function addUser(data: { name: string; email: string; age: number }): Promise<ServiceResponse<User | null>> {
  try {
    const newId = users.length > 0 ? Math.max(...users.map(u => u.id)) + 1 : 1;
    const now = new Date();
    const newUser: User = {
      id: newId,
      createdAt: now,
      updatedAt: now,
      ...data,
    };
    users.push(newUser);
    return ServiceResponse.success<User>("User created", newUser, StatusCodes.CREATED);
  } catch (ex) {
    const errorMessage = `Error creating user: ${(ex as Error).message}`;
    multiLogger.error(errorMessage);
    return ServiceResponse.failure("An error occurred while creating user.", null, StatusCodes.INTERNAL_SERVER_ERROR);
  }
}

// Delete a user by ID
export async function deleteUser(id: number): Promise<ServiceResponse<null>> {
  try {
    const idx = users.findIndex(u => u.id === id);
    if (idx === -1) {
      return ServiceResponse.failure("User not found", null, StatusCodes.NOT_FOUND);
    }
    users.splice(idx, 1);
    return ServiceResponse.success<null>("User deleted", null);
  } catch (ex) {
    const errorMessage = `Error deleting user with id ${id}: ${(ex as Error).message}`;
    multiLogger.error(errorMessage);
    return ServiceResponse.failure("An error occurred while deleting user.", null, StatusCodes.INTERNAL_SERVER_ERROR);
  }
}

// Retrieves all users from the database
export async function findAll(): Promise<ServiceResponse<User[] | null>> {
  try {
    if (!users || users.length === 0) {
      return ServiceResponse.failure("No Users found", null, StatusCodes.NOT_FOUND);
    }
    return ServiceResponse.success<User[]>("Users found", users);
  } catch (ex) {
    const errorMessage = `Error finding all users: $${(ex as Error).message}`;
    multiLogger.error(errorMessage);
    return ServiceResponse.failure(
      "An error occurred while retrieving users.",
      null,
      StatusCodes.INTERNAL_SERVER_ERROR,
    );
  }
}

// Retrieves a single user by their ID
export async function findById(id: number): Promise<ServiceResponse<User | null>> {
  try {
    const user = users.find((user) => user.id === id) || null;
    if (!user) {
      return ServiceResponse.failure("User not found", null, StatusCodes.NOT_FOUND);
    }
    return ServiceResponse.success<User>("User found", user);
  } catch (ex) {
    const errorMessage = `Error finding user with id ${id}:, ${(ex as Error).message}`;
    multiLogger.error(errorMessage);
    return ServiceResponse.failure("An error occurred while finding user.", null, StatusCodes.INTERNAL_SERVER_ERROR);
  }
}
