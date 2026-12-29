/** What route handlers asked to run after their response. */
export const afterTasks: (() => unknown)[] = [];

export async function runAfterTasks(): Promise<void> {
  for (const task of afterTasks.splice(0)) await task();
}
