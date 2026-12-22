# CareerTrack Pro

**Discover opportunities. Check your fit. Prepare for your future.**

CareerTrack Pro is a MERN-stack career opportunity and readiness platform designed to connect students and recruiters through a role-based system. Students can manage their career profiles and track their opportunities, while recruiters can manage company information, publish opportunities and review applicants.

## Key Features

### Student Module
- Student registration and secure login.
- Personal student dashboard.
- Profile management, including education, skills, languages, tools, projects and experience.
- Profile completion checklist.
- Student-specific dashboard summaries for saved opportunities and applications.

### Recruiter Module
- Recruiter registration and secure login.
- Company profile creation and management.
- Recruiter dashboard.
- Create, view, update and close job opportunities.
- View applicants for recruiter-owned opportunities.
- Update application statuses.
- Ownership checks to prevent recruiters from managing another recruiter's opportunities.

### Security and Validation
- Password hashing using bcrypt.
- JWT-based authentication.
- Role-based access control for students and recruiters.
- Protected API routes.
- Input validation and error handling.
- Login rate limiting.
- MongoDB data models with validation and uniqueness constraints.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite 7, CSS |
| Backend | Node.js, Express 5 |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcrypt |
| Testing | Node.js built-in test runner |
| Version Control | Git, GitHub |

## Project Architecture

The project follows a frontend-backend architecture.

- **Client:** React application responsible for the user interface, authentication context and dashboards.
- **Server:** Express application responsible for REST APIs, authentication, authorization, validation and business logic.
- **Database:** MongoDB stores user accounts, student profiles, company profiles, opportunities, applications and related records.

## Project Structure

```text
CareerTrack-Pro/
│
├── client/
│   └── src/
│       ├── components/
│       ├── App.jsx
│       ├── authApi.js
│       ├── AuthContext.jsx
│       ├── recruiterApi.js
│       ├── studentApi.js
│       └── styles.css
│
├── server/
│   └── src/
│       ├── config/
│       ├── controllers/
│       ├── middleware/
│       ├── models/
│       ├── routes/
│       ├── scripts/
│       ├── utils/
│       └── server.js
│
├── .env.example
├── package.json
└── README.md
```

## Installation and Setup

### Prerequisites
- Node.js 20.19.0 or newer.
- npm.
- MongoDB Atlas account or a local MongoDB instance.

### 1. Clone the repository

```bash
git clone https://github.com/sneha03-ss/CareerTrack-Pro.git
cd CareerTrack-Pro
```

### 2. Install dependencies

```bash
npm install --prefix server
npm install --prefix client
```

### 3. Configure environment variables

Create a `.env` file inside the `server` directory using `.env.example` as a reference.

Configure:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_random_secret_of_at_least_32_characters
```

Never commit your actual `.env` file or expose database credentials and secrets.

### 4. Start the backend

From the project root:

```bash
npm run dev:server
```

### 5. Start the frontend

Open another terminal in the project root:

```bash
npm run dev:client
```

The frontend runs on the Vite development server, and the backend runs on port 5000.

### 6. Verify the backend

Visit:

```text
http://localhost:5000/api/health
```

## Testing and Verification

Run backend automated tests:

```bash
npm test --prefix server
```

Run backend syntax checks:

```bash
npm run check:server
```

Create a production frontend build:

```bash
npm run build:client
```

**Latest verified results:**
- Backend automated tests: 50 passed, 0 failed.
- Backend syntax checks: Passed.
- Frontend production build: Passed.

## Development with Code0

Code0 was used as an AI-assisted development tool during the project.

Development activities included:
- Establishing the MERN project structure and backend foundation.
- Implementing authentication, password security and role-based access.
- Developing student profile and dashboard functionality.
- Building recruiter company and opportunity management features.
- Reviewing validation, testing and error-handling behaviour.

Implementation changes were reviewed and verified through automated tests, syntax checks, production builds and manual application checks where performed.

## Limitations and Future Improvements

- Opportunity discovery and advanced filtering can be expanded.
- Application submission and student application tracking can be developed further.
- Skill matching and career-readiness recommendations can be introduced.
- Resume file uploads and additional profile features can be added.
- More extensive browser, mobile and live database integration testing is required.

## Repository

GitHub: https://github.com/sneha03-ss/CareerTrack-Pro

---

**CareerTrack Pro — Built as a full-stack MERN development project.**