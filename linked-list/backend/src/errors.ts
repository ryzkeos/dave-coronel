export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}

export const invalid = (message: string, fields?: Record<string, string>) =>
  new ApiError(422, 'validation_error', message, fields);
export const unauthorized = (message = 'Sign in to continue.') => new ApiError(401, 'unauthorized', message);
export const forbidden = (message = 'You do not have access to this action.') => new ApiError(403, 'forbidden', message);
export const not_found = (message = 'Record not found.') => new ApiError(404, 'not_found', message);
export const conflict = (message: string, fields?: Record<string, string>) => new ApiError(409, 'conflict', message, fields);
