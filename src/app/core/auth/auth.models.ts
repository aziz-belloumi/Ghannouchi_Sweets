export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  fullName: string;
  email: string;
  roles: string[];
}

export interface AdminUser {
  email: string;
  fullName: string;
  roles: string[];
}

export interface Session {
  accessToken: string;
  refreshToken: string;
  user: AdminUser;
}

export const ADMIN_ROLE = 'Admin';
