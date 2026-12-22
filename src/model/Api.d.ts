/**
 * Minimal shape of an error thrown by the HTTP client (axios-like),
 * used to read the backend message in catch blocks without `any`.
 */
export interface ApiErrorLike {
  response?: { data?: { message?: string } };
  message?: string;
}
