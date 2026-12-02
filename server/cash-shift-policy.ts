export interface CashShiftActor {
  id?: unknown;
  _id?: unknown;
  role?: unknown;
  branchId?: unknown;
  permissions?: unknown;
}

export interface CashShiftRecord {
  cashierId?: unknown;
  branchId?: unknown;
}

export function isCashShiftAdmin(actor: CashShiftActor | null | undefined): boolean {
  return actor?.role === "admin";
}

export function canUseCashDrawer(actor: CashShiftActor | null | undefined): boolean {
  return isCashShiftAdmin(actor) ||
    (Array.isArray(actor?.permissions) && actor.permissions.includes("pos.access"));
}

export function getCashShiftActorId(actor: CashShiftActor | null | undefined): string {
  return String(actor?.id || actor?._id || "");
}

export function resolveCashShiftBranch(
  actor: CashShiftActor,
  requestedBranchId?: unknown,
): { ok: true; branchId?: string } | { ok: false; reason: "branch_forbidden" | "missing_branch" } {
  const requested = String(requestedBranchId || "");
  if (isCashShiftAdmin(actor)) {
    return { ok: true, branchId: requested || String(actor.branchId || "") || undefined };
  }

  const assigned = String(actor.branchId || "") || "main";
  if (requested && requested !== assigned) return { ok: false, reason: "branch_forbidden" };
  return { ok: true, branchId: assigned };
}

export function canManageCashShift(
  actor: CashShiftActor | null | undefined,
  shift: CashShiftRecord | null | undefined,
): boolean {
  if (!actor || !shift || !canUseCashDrawer(actor)) return false;
  return isCashShiftAdmin(actor) || getCashShiftActorId(actor) !== "" &&
    String(shift.cashierId || "") === getCashShiftActorId(actor);
}

export function canViewCashShiftReport(
  actor: CashShiftActor | null | undefined,
  requestedBranchId: unknown,
): boolean {
  if (!actor) return false;
  if (isCashShiftAdmin(actor)) return true;
  if (!Array.isArray(actor.permissions) || !actor.permissions.includes("reports.view")) return false;
  const assigned = String(actor.branchId || "") || "main";
  return String(requestedBranchId || "") === assigned;
}
