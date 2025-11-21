# High-Level Overview: Import & Database Initialization

This backend uses a modular import system to set up the database and seed initial data for development and testing. The process is orchestrated mainly through two files: `db.ts` and `index.ts`.

## 1. Entry Point: `index.ts`

- The Express server starts here.
- Calls `initMongoose()` to connect to MongoDB.
- Calls `setupDB()` to drop existing collections (if needed) and import data from YAML/JSON files.
- The import order is important: degrees, academic calendars, rooms, courses, course sections, then users.
- Routers for API endpoints are registered after the database is ready.

## 2. Database Setup: `db.ts`

- Defines all Mongoose models for academic, course, and user data.
- Maps YAML/JSON files to their respective import functions.
- `initMongoose()` connects to MongoDB and ensures all collections exist.
- `setupDB()` coordinates the import process:
  - Drops collections if requested.
  - Imports graduation requirements, calendars, rooms, courses, course sections, and users in order.
  - Links academic records to programs for students.
- Uses batch import helpers to read YAML files and populate collections.

## 3. Import Functions: `import.service.ts`

- Each import function parses YAML/JSON and creates or updates database entries.
- Handles deduplication and logging for skipped/updated records.

## 4. SemesterId Formatting

- `1XXY`
- `XX` being the last two digits of year (2025 -> 25)
- `Y` being the term
  - 1: winter
  - 5: spring
  - 6: summer I
  - 7: summer II
  - 8: fall

## Relevant Files

- `backend/src/db/db.ts`: Models, import logic, and setup functions.
- `backend/src/index.ts`: Server entry, DB setup, and API routing.
- `backend/src/import/import.service.ts`: Import helpers for each data type.
- `backend/src/data/`: YAML/JSON source files for import.
- `frontend/src/pages/profile/AcademicHistoryTab.tsx`: Student view for academic history (uses imported data).

---

**How it works:**  
When the backend server starts, it connects to MongoDB, drops and recreates collections, and imports all required data from YAML/JSON files. This ensures a consistent, fresh state for development and testing. The imported data powers the student view and other features in the app.
