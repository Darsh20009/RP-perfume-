---
name: Admin password recovery
description: Confirmed reset path for administrator sign-in failures.
---

For this app, update the Replit secret ADMIN_INITIAL_PASSWORD through the secure secrets flow, then restart the app so startup reseeds the existing admin account. Never request or print the value in chat.

**Why:** the user confirmed this reset path restored administrator login after an incorrect-password error.

**How to apply:** when this app's admin password is rejected, use the secret flow and restart; do not hardcode or expose the password.
