/**
 * Auth endpoints (PL.API/Controllers/AuthController.cs).
 * POST /auth/login returns ApiResponse<string> whose data is the JWT.
 */
export interface LoginDto {
  email: string;
  password: string;
}

/** POST /auth/change-password → ApiResponse<string>. */
export interface ChangePasswordDto {
  currentPassword: string;
  newPassword: string;
}
