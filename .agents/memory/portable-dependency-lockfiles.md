---
name: Portable dependency lockfiles
description: Keep dependency lockfiles usable by the external Render build.
---

Before pushing dependency changes, make sure lockfile download URLs do not reference Replit-internal hosts.

**Why:** this project also builds on Render, where Replit-internal package registry names cannot resolve and stop dependency installation.

**How to apply:** retain approved package versions and integrity hashes, but use their public npm tarball URLs in committed lockfiles. Do not disable or bypass Replit's package security checks.
