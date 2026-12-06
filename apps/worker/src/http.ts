export class RequestError extends Error {
  constructor(
    readonly status: 400 | 404 | 503,
    message: string,
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
  }
}
