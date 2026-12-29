type Details = { fields?: Record<string, string>; current?: unknown };

/** An error the client is meant to see. Anything else becomes a 500 without details. */
export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields?: Record<string, string>;
  readonly current?: unknown;

  constructor(status: number, code: string, message: string, details: Details = {}) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.fields = details.fields;
    this.current = details.current;
  }
}

export const unauthorized = (message = "Sign in to continue.") =>
  new AppError(401, "unauthorized", message);

export const forbidden = (message = "Your role can read but not change this.") =>
  new AppError(403, "forbidden", message);

export const notFound = () => new AppError(404, "not_found", "Not found.");

export const invalid = (fields: Record<string, string>) =>
  new AppError(422, "invalid", "Some of the details are not valid.", { fields });

/** The same code as `invalid`, with a message that says why no field is named. */
export const tooLarge = () =>
  new AppError(422, "invalid", "That is too much to send. Shorten the text and try again.", {
    fields: {},
  });

export const rateLimited = () =>
  new AppError(429, "rate_limited", "Too many attempts. Wait a minute and try again.");

export const conflict = (current: { value: unknown; version: number }) =>
  new AppError(409, "conflict", "Someone else changed this first.", { current });

export const incidentResolved = () =>
  new AppError(409, "incident_resolved", "This incident is resolved. Reopen it to make changes.");

export const incidentOpen = () =>
  new AppError(409, "incident_open", "This incident is already open.");

export function errorResponse(error: AppError): Response {
  const { status, code, message, fields, current } = error;
  return Response.json({ error: { code, message, fields, current } }, { status });
}
