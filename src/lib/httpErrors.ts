import { isAxiosError } from "axios";

export function httpStatus(error: unknown): number | undefined {
  return isAxiosError(error) ? error.response?.status : undefined;
}

export function isAuthRejection(error: unknown): boolean {
  const status = httpStatus(error);
  return status === 401 || status === 403;
}

/** The app never answered: no connection, or the gateway could not reach it. */
export function isNetworkError(error: unknown): boolean {
  if (!isAxiosError(error)) return false;
  const status = error.response?.status;
  return !status || (status >= 502 && status <= 504);
}

/** The reason to show the user. */
export function errorMessage(error: unknown): string {
  if (isNetworkError(error)) return "No connection to the server.";
  if (isAxiosError<{ error?: string; message?: string }>(error)) {
    const answer = error.response?.data;
    return answer?.error ?? answer?.message ?? "The server could not do that.";
  }
  return error instanceof Error ? error.message : "Something went wrong.";
}
