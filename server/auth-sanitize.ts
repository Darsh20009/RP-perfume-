export function sanitizeUserForClient(input: any) {
  const user = typeof input?.toObject === "function" ? input.toObject() : input;
  if (!user || typeof user !== "object") return user;
  const {
    password,
    passwordResetCode,
    passwordResetCodeExpires,
    passwordResetToken,
    passwordResetTokenExpires,
    passwordResetAttempts,
    activationToken,
    activationExpires,
    adminBootstrapPasswordHash,
    googleId,
    appleId,
    ...safeUser
  } = user;
  return safeUser;
}

export function saveSessionBeforeResponse(req: any, callback: (error?: any) => void) {
  if (typeof req?.session?.save !== "function") return callback();
  req.session.save((error: any) => callback(error || undefined));
}
