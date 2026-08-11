export interface User {
  id: string;
  name: string;
  email: string;
  company: string;
  avatar_url?: string;
  role?: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}
