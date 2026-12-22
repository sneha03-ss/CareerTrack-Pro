# CareerTrack Pro

**Discover opportunities. Check your fit. Prepare for your future.**

CareerTrack Pro is a MERN-stack career opportunity and readiness platform designed to connect students and recruiters through a role-based system. Students can manage their career profiles and track their opportunities, while recruiters can manage company information, publish opportunities and review applicants.


## Problem Identification & Solution Approach

Existing platforms such as LinkedIn and Internshala already provide career and recruitment services. However, CareerTrack Pro was developed as a simplified, student-focused platform that brings essential student and recruiter workflows together in one place.

### The Problem

Students often use different platforms to manage their career profiles, discover relevant opportunities, and track job or internship applications. Recruiters also need convenient ways to publish opportunities, review applicants, and manage applications.

### Our Solution

CareerTrack Pro brings these basic workflows together in one platform using the MERN stack.

- **For Students:** Create and maintain profiles, explore career opportunities, view rule-based skill match scores, apply for opportunities, and track application statuses.
- **For Recruiters:** Manage company profiles, publish and manage opportunities, view applicants, and update application statuses.

The objective of this project is to develop a functional, student-focused career platform while demonstrating practical implementation of full-stack web development concepts.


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

Code0 was used as an AI-assisted development tool throughout the development of CareerTrack Pro. It helped with implementation planning, code generation, debugging and reviewing different parts of the application.

### Development Activities

**1. MERN Project Setup**
- Used Code0 to plan and establish the React frontend, Express backend and MongoDB connection.
- Helped organise the application into separate client and server directories.
- Independently verified the backend health endpoint and database connection.

**2. Authentication and Database Implementation**
- Used Code0 to implement registration, login, JWT authentication and password hashing.
- Helped create database models and role-based authorization for students and recruiters.
- Reviewed the authentication flow and tested student and recruiter registration and login.

**3. Student Dashboard and Profile Management**
- Used Code0 to develop student dashboard APIs and profile management functionality.
- Helped implement profile validation and student-specific data access.
- Independently tested profile updates, refresh persistence and role restrictions.

**4. Recruiter Dashboard and Opportunity Management**
- Used Code0 to implement recruiter company profiles, opportunity management and applicant-related APIs.
- Reviewed ownership checks and role-based access restrictions.
- Added regression tests for partial opportunity updates, validation and recruiter-specific access.

**5. Testing, Debugging and Code Review**
- Used Code0 to review implementation issues, improve partial-update validation and add regression tests.
- Verified the application using backend automated tests, server syntax checks and frontend production builds.
- Final verification recorded 50 passing backend tests, successful syntax checks and a successful frontend build.

### Independent Verification

Code0 assisted with implementation, but the development work was not accepted without verification. I reviewed the generated changes, ran the available tests and build commands, and manually checked the student authentication and profile workflows.

The recruiter dashboard implementation was covered by automated tests and still required further end-to-end browser verification at the time of documentation.

### Outcome

Code0 helped accelerate development and debugging while providing an opportunity to understand full-stack application structure, REST APIs, authentication, database models, validation and testing.

## Limitations and Future Improvements

- Opportunity discovery and advanced filtering can be expanded.
- Application submission and student application tracking can be developed further.
- Skill matching and career-readiness recommendations can be introduced.
- Resume file uploads and additional profile features can be added.
- More extensive browser, mobile and live database integration testing is required.

## Repository

GitHub: https://github.com/sneha03-ss/CareerTrack-Pro

---

## Application Screenshots

The following screenshots demonstrate the main workflows and interfaces of CareerTrack Pro.

### 1. Authentication

**Create Account**

![Create Account](screenshots/create%20account%20page%20screenshot.png)

**Sign In**

![Sign In](screenshots/sign%20in%20page%20screenshot.png)

### 2. Student Dashboard and Profile

**Student Overview**

![Student Overview](screenshots/student%20account%20overview.png)

**Student Profile**

![Student Profile](screenshots/student%20account%20profile.png)

**Student Profile Details**

![Student Profile Details](screenshots/student%20account%20profile1.png)

**Additional Profile Details**

![Additional Profile Details](screenshots/student%20account%20profile2.png)

### 3. Student Opportunities and Applications

**Browse Opportunities**

![Student Opportunities](screenshots/student%20acc%20opportunities.png)

**My Applications**

![Student Applications](screenshots/student%20account%20applications.png)

### 4. Recruiter Dashboard

**Recruiter Overview**

![Recruiter Overview](screenshots/recruiter%20account%20overview.png)

**Company Profile**

![Company Profile](screenshots/recuiter%20account%20company%20profile.png)

### 5. Recruiter Opportunity Management

**Manage Opportunities**

![Recruiter Opportunities](screenshots/recruiter%20account%20opportunities.png)

**Applicants**

![Recruiter Applicants](screenshots/recuriter%20account%20applicants.png)

**CareerTrack Pro — Built as a full-stack MERN development project.**