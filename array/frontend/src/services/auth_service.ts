import type { User } from "../types/api_types";
import { api } from "./api_service";

export interface SignupInput {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
}

export const auth_service = {
  me: () => api.get<User>("/auth/me"),
  login: (email: string, password: string) => api.post<User>("/auth/login", { email, password }),
  signup: (input: SignupInput) => api.post<User>("/auth/signup", input),
  logout: () => api.post<{ logged_out: boolean }>("/auth/logout"),
  update_profile: (fields: Partial<Pick<User, "first_name" | "last_name" | "week_start">>) =>
    api.patch<User>("/auth/profile", fields),
  change_password: (current_password: string, new_password: string) =>
    api.post<{ changed: boolean }>("/auth/change_password", { current_password, new_password }),
  upload_avatar: (file: File) => api.upload<User>("/auth/avatar", file),
  remove_avatar: () => api.delete<User>("/auth/avatar"),
};
