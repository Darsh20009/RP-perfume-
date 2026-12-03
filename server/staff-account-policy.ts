export const STAFF_ACCOUNT_ROLES = [
  "admin",
  "assistant_manager",
  "tech_support",
  "accountant",
  "legal_consultant",
  "employee",
  "support",
  "cashier",
] as const;

export function isStaffAccountRole(role: unknown): boolean {
  return typeof role === "string" &&
    STAFF_ACCOUNT_ROLES.includes(role as (typeof STAFF_ACCOUNT_ROLES)[number]);
}

export function shouldStaffAccountBeActive(role: unknown, currentValue: unknown): boolean {
  return isStaffAccountRole(role) || currentValue !== false;
}
