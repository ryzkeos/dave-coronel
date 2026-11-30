export type Role = 'admin' | 'tracer' | 'viewer';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: Role;
  phone?: string | null;
  avatar?: string | null;
}
