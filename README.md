# CareerTrack Pro

CareerTrack Pro is a MERN career opportunity and readiness platform for students and recruiters.

## Phase 1 setup

The initial project structure is split into a Vite React frontend and an Express/Mongoose backend.

### Requirements

- Node.js 20.19.0 or newer (required by Mongoose 9)
- npm
- MongoDB running locally or a MongoDB Atlas connection string

### Setup

1. Copy `.env.example` to `server/.env`.
2. Set `MONGO_URI` to a valid MongoDB connection string and `JWT_SECRET` to a random secret of at least 32 characters.
3. Install dependencies:
   - `cd server && npm install`
   - `cd client && npm install`
4. Start the backend:
   - `cd server && npm run dev`
5. Start the frontend:
   - `cd client && npm run dev`

The API health check is available at `http://localhost:5000/api/health`.

## Authentication API

- `POST /api/auth/register` creates a student or recruiter account and returns a bearer token.
- `POST /api/auth/login` verifies credentials and returns a bearer token.
- `GET /api/auth/me` returns the authenticated account; send the token in the `Authorization: Bearer <token>` header.

Passwords are stored as bcrypt hashes. The API accepts only the `student` and `recruiter` roles, and the JWT signing secret must be configured in `server/.env`; never commit that file.

## Legacy username index migration

The User schema accepts an optional username and declares a unique partial index for string values. This permits registrations without usernames while preserving uniqueness for usernames that are provided.

The one-time MongoDB 8 migration script is `server/src/scripts/migrateUsernameIndex.js`. It performs a read-only preflight by default and prints counts only, never username values or connection details:

```text
node server/src/scripts/migrateUsernameIndex.js
```

Only after reviewing the preflight and arranging an appropriate maintenance window, an operator may explicitly apply it:

```powershell
$env:CONFIRM_USERNAME_INDEX_MIGRATION = "YES_I_HAVE_REVIEWED_USERNAME_INDEX_MIGRATION"
node server/src/scripts/migrateUsernameIndex.js --apply
Remove-Item Env:CONFIRM_USERNAME_INDEX_MIGRATION
```

The script checks the exact legacy and email index definitions, rejects invalid or duplicate username values, creates and verifies `username_string_unique`, then drops only the exact `username_1` index. If any check fails before that final operation, it leaves the legacy index in place. Do not run this migration until its dry-run output and backup/maintenance plan have been reviewed. The migration does not update or delete documents. Rolling back application code does not require restoring the stricter full index; restoring that index may fail once new documents omit usernames, and this migration must not fabricate or remove username data to force rollback.
