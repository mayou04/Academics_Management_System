import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import yaml from "js-yaml";
import type { User } from "@/router/user.types";

interface YamlUser {
  SBU_ID?: number;
  first_name: string;
  last_name: string;
  email: string;
  majors?: string[];
  graduation?: string;
}

interface YamlData {
  registrars: YamlUser[];
  academic_advisors: YamlUser[];
  instructors: YamlUser[];
  students: YamlUser[];
}

// ESM-compatible way to get __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load users from the YAML file
const loadUsers = (): User[] => {
  try {
    const yamlPath = path.join(__dirname, "..", "data", "users1.yaml");
    const fileContents = fs.readFileSync(yamlPath, "utf8");
    const data = yaml.load(fileContents) as YamlData;

    let idCounter = 1;
    const allUsers: User[] = [];

    const processUsers = (users: YamlUser[], role: string) => {
      if (users) {
        users.forEach((user) => {
          allUsers.push({
            id: user.SBU_ID || idCounter++,
            name: `${user.first_name} ${user.last_name}`,
            email: user.email,
            role: role,
            major: user.majors ? user.majors.join(", ") : undefined,
            graduationTerm: user.graduation,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
        });
      }
    };

    processUsers(data.registrars, "Registrar");
    processUsers(data.academic_advisors, "Academic Advisor");
    processUsers(data.instructors, "Instructor");
    processUsers(data.students, "Student");

    return allUsers;
  } catch (e) {
    console.error("Failed to load or parse users1.yaml:", e);
    return [];
  }
};

export const users: User[] = loadUsers();

// Simulate MongoDB-like database operations

export async function searchUsers(name?: string, major?: string, gradTerm?: string): Promise<User[]> {
  let filteredUsers = users.filter((u) => u.role === "Student");

  if (name) {
    filteredUsers = filteredUsers.filter((u) => u.name.toLowerCase().includes(name.toLowerCase()));
  }

  if (major) {
    filteredUsers = filteredUsers.filter((u) => u.major && u.major.toLowerCase().includes(major.toLowerCase()));
  }

  if (gradTerm) {
    filteredUsers = filteredUsers.filter(
      (u) => u.graduationTerm && u.graduationTerm.toLowerCase().includes(gradTerm.toLowerCase()),
    );
  }

  return filteredUsers;
}

export async function getAllUsers(): Promise<User[]> {
  return users;
}

export async function getUserById(id: number): Promise<User | undefined> {
  return users.find((u) => u.id === id);
}

export async function createUser(user: Omit<User, "id" | "createdAt" | "updatedAt">): Promise<User> {
  const newUser: User = {
    ...user,
    id: users.length > 0 ? Math.max(...users.map((u) => u.id)) + 1 : 1,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  users.push(newUser);
  return newUser;
}

export async function updateUser(
  id: number,
  updates: Partial<Omit<User, "id" | "createdAt">>,
): Promise<User | undefined> {
  const idx = users.findIndex((u) => u.id === id);
  if (idx === -1) return undefined;
  users[idx] = {
    ...users[idx],
    ...updates,
    updatedAt: new Date(),
  };
  return users[idx];
}

export async function deleteUser(id: number): Promise<User | undefined> {
  const idx = users.findIndex((u) => u.id === id);
  if (idx === -1) return undefined;
  const [deleted] = users.splice(idx, 1);
  return deleted;
}
