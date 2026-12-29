/** Runs once when the server starts, so bad production settings stop it at once. */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NODE_ENV === "production") {
    const { checkEnvOrExit } = await import("@/server/startup");
    checkEnvOrExit();
  }
}
