export interface IUser {
  id: number;
  name: string;
  email: string;
  role: string;
  major?: string;
  graduationTerm?: string | null;
  picture?: string; // Assuming picture might be available
  createdAt: string;
  updatedAt: string;
}
