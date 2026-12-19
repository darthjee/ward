# Plan: Group backend specs of the same source file into a folder named after it

Issue: [344-group-backend-specs-of-the-same-source-file-into-a-folder-named-after-it.md](../../issues/344-group-backend-specs-of-the-same-source-file-into-a-folder-named-after-it.md)

## Overview
Move 75 backend spec files (24 source files, in `auth` and `bank`) into folders named after their source file, move one shared helper to `auth/support/`, and update the docs. Pure move: no test behavior changes, one pull request.

See [backend.md](backend.md) for the full plan.
