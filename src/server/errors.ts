/** An error whose message is safe and useful to show to the person using the app. */
export class AppError extends Error {
  constructor(public status: number, message: string, public fields?: Record<string, string>) {
    super(message);
  }
}
export const notFound = (what = "That") => new AppError(404, `${what} could not be found.`);
