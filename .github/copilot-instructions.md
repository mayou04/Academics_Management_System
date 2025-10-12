# Copilot Instructions

This document provides essential guidance for AI agents to effectively contribute to this codebase.

## Getting Started: Monorepo & Core Workflows

This is a `pnpm` monorepo with a `frontend` and a `backend`. All commands should be run from the project root.

- **Installation**: `pnpm install`
- **Development**: `pnpm dev` (starts both frontend and backend servers)
- **Build**: `pnpm build`
- **Linting & Formatting**: `pnpm lint` and `pnpm format`
- **Type Checking**: `pnpm type-check`

The frontend runs on `http://localhost:3010` and the backend on `http://localhost:3000`.

**VS Code Environment**: The project includes a `.vscode/` directory with recommended extensions and settings. Please install them when prompted for a consistent development experience.

## Backend Architecture

The backend is a TypeScript Express.js application with a clear separation of concerns.

- **Entrypoint**: `backend/src/index.ts` starts the server defined in `backend/src/server.ts`.
- **Routing**: API routes are defined in `backend/src/router/`. Each router handles a specific domain (e.g., `user.router.ts`).
- **Business Logic (Services)**: Core logic resides in `backend/src/services/`. For example, `plan-generate.service.ts` contains the logic for generating academic plans.
- **Data Access (Repositories)**: The `backend/src/repository/` directory contains the data access layer, which uses Mongoose to interact with MongoDB. For example, `course.repository.ts` handles all database operations for courses.
- **Validation (Schemas)**: We use Zod for robust request and data validation. Schemas are defined in `backend/src/schemas/`. For example, `user.schema.ts` defines the shape of user-related data.

**Key Pattern**: A typical request flows from a `router` to a `service` (for business logic) and then to a `repository` (for database interaction). Always follow this pattern.

## Frontend Architecture

The frontend is a React application built with Vite and styled with Tailwind CSS.

- **Component Structure**: Reusable components are in `frontend/src/components/`, and page-level components are in `frontend/src/pages/`.
- **Routing**: Client-side routing is managed by React Router in `frontend/src/routes.tsx`.
- **State Management**:
  - Global state is handled via React Context in `frontend/src/contexts/`:
    - `AuthContext.tsx`: Manages user authentication state.
    - `RoleContext.tsx`: Manages the user's current role (e.g., Student, Advisor), which is persisted in `localStorage`.
  - Server state (API data) is managed using custom hooks, primarily `frontend/src/hooks/api.ts`, which centralizes `fetch` logic.
- **Protected Routes**: The `frontend/src/components/ProtectedRoute.tsx` component is used to restrict access to pages based on user authentication and roles.
- **Styling**: Use Tailwind CSS utility classes for styling. Global styles are in `frontend/src/global.css`.

## Important Conventions

- **API Communication**: The frontend communicates with the backend via a proxy configured in `frontend/vite.config.ts`. All API calls should be directed to `/api/...`.
- **Environment Variables**: Both frontend and backend use `.env` files for environment variables. See the root `README.md` for setup instructions.
- **Data Seeding & Scripts**: The `backend/data/` directory contains YAML and JSON files used for seeding the database. The `backend/scripts/` directory contains important one-off scripts, such as `scrape-courses.ts` for populating course data.
- **Testing**: The backend uses Playwright for end-to-end tests. Test files are located in `backend/tests/`. The primary test script is `pnpm test` within the `backend` directory.
- **Deployment**: The `infra/` directory contains Docker and Nginx configurations for production deployment. While not used in day-to-day development, it's good to be aware of the production setup.
