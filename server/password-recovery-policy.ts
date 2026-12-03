function normalizeName(value: unknown): string {
  return typeof value === "string"
    ? value.trim().replace(/\s+/g, " ").toLocaleLowerCase()
    : "";
}

export function matchesPasswordRecoveryIdentity(
  submittedName: unknown,
  accountName: unknown,
  hasMatchingOrder: boolean,
): boolean {
  const submitted = normalizeName(submittedName);
  const stored = normalizeName(accountName);
  return Boolean(submitted && stored && submitted === stored && hasMatchingOrder);
}
