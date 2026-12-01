import assert from "node:assert/strict";
import test from "node:test";
import { sanitizeUserForClient, saveSessionBeforeResponse } from "./auth-sanitize";

test("user responses omit password and account recovery secrets", () => {
  const safe = sanitizeUserForClient({
    id: "user-1",
    name: "Test user",
    role: "admin",
    password: "hashed-value",
    passwordResetCode: "123456",
    passwordResetCodeExpires: new Date(),
    passwordResetToken: "reset-token",
    passwordResetTokenExpires: new Date(),
    passwordResetAttempts: 2,
    activationToken: "activation-token",
    activationExpires: new Date(),
    googleId: "provider-id",
    appleId: "provider-id",
  });

  assert.deepEqual(safe, {
    id: "user-1",
    name: "Test user",
    role: "admin",
  });
});

test("login response waits for the session store write", async () => {
  const events: string[] = [];
  await new Promise<void>((resolve, reject) => {
    saveSessionBeforeResponse({
      session: {
        save(callback: (error?: Error | null) => void) {
          events.push("save-started");
          setTimeout(() => {
            events.push("save-finished");
            callback();
          }, 0);
        },
      },
    }, (error) => {
      if (error) return reject(error);
      events.push("response-ready");
      resolve();
    });
  });
  assert.deepEqual(events, ["save-started", "save-finished", "response-ready"]);
});

test("session store errors are passed to the login response handler", async () => {
  const expected = new Error("session write failed");
  const received = await new Promise((resolve) => {
    saveSessionBeforeResponse({
      session: {
        save(callback: (error?: Error | null) => void) {
          callback(expected);
        },
      },
    }, resolve);
  });
  assert.equal(received, expected);
});
