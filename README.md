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
