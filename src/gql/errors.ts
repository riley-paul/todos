import { GraphQLError } from "graphql";

// graphql-yoga masks any thrown error that isn't a GraphQLError as
// "Unexpected error.", so only errors created here reach clients verbatim.
export type ErrorCode =
  "NOT_FOUND" | "FORBIDDEN" | "CONFLICT" | "INVALID_INPUT";

const appError = (code: ErrorCode, message: string) =>
  new GraphQLError(message, { extensions: { code } });

export const notFound = (message: string) => appError("NOT_FOUND", message);
export const forbidden = (message: string) => appError("FORBIDDEN", message);
export const conflict = (message: string) => appError("CONFLICT", message);
export const invalidInput = (message: string) =>
  appError("INVALID_INPUT", message);
