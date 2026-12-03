import { verifyPassword } from "./password";

export async function shouldResetAdminPassword(
  configuredPassword: string,
  savedBootstrapHash: unknown,
): Promise<boolean> {
  if (typeof savedBootstrapHash !== "string" || !savedBootstrapHash) return true;
  return !(await verifyPassword(configuredPassword, savedBootstrapHash));
}
