// Tests call route handlers without a Next.js request, where `after` throws. The tasks are kept
// for a test to run when it chooses.
import { vi } from "vitest";
import { afterTasks } from "../helpers/after";

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: (task: () => unknown) => void afterTasks.push(task),
}));
