---
name: Admin password recovery
description: Confirmed reset path for administrator sign-in failures.
---

For this app, changing the Replit secret `ADMIN_INITIAL_PASSWORD` and restarting resets the seeded admin password. An unchanged secret must not overwrite a password changed from inside the app on every restart. Never request or print the secret value in chat.

**Why:** the user confirmed secret rotation restored administrator login after an incorrect-password error; repeated startup overwrites made later sign-ins inconsistent.

**How to apply:** when the admin password is rejected, rotate the secret through Replit's secure flow and restart. The app should compare a stored hash of the bootstrap secret and only reset when the configured secret changes.
