/** The ID token ("credential") Google Identity Services hands back after the user picks an account. */
export interface GoogleSignInRequest {
  credential: string;
}

export interface GoogleConfig {
  clientId: string | null;
}

export interface RefreshRequest {
  refreshToken: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  fullName: string;
  email: string;
}

export interface AuthUser {
  email: string;
  fullName: string;
}
