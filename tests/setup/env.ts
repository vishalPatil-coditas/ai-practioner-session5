// Runs before each test file. Values here are dummies for a local test database.
Object.assign(process.env, {
  DATABASE_URL:
    process.env.TEST_DATABASE_URL ??
    "postgresql://incident:local-dev-only@127.0.0.1:5432/incident_response_test",
  APP_URL: "http://localhost:3000",
  BETTER_AUTH_SECRET: "test-only-secret-that-is-long-enough",
  MAIL_TRANSPORT: "smtp",
  MAIL_FROM: "Incident Response <noreply@example.com>",
  SMTP_HOST: "127.0.0.1",
  SMTP_PORT: process.env.SMTP_PORT ?? "1025",
  SIGNIN_MAX_FAILURES: "5",
  EMAIL_ALLOWLIST: "",
  TEAM_TIME_ZONE: "Asia/Kolkata",
});
