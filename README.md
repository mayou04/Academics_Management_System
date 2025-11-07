# Project Setup & Documentation

This document provides all the necessary instructions for setting up the development environment, running the application, and deploying it to production.

## Table of Contents

- [Project Setup \& Documentation](#project-setup--documentation)
  - [Table of Contents](#table-of-contents)
  - [Tech Stack](#tech-stack)
  - [Prerequisites](#prerequisites)
  - [Development Setup](#development-setup)
      - [1. Clone \& Install Dependencies](#1-clone--install-dependencies)
      - [2. VS Code Configuration](#2-vs-code-configuration)
      - [3. Playwright Installation](#3-playwright-installation)
      - [4. Create a folder for MongoDB data](#4-create-a-folder-for-mongodb-data)
  - [Available Scripts](#available-scripts)
  - [Running for Development](#running-for-development)
  - [Production Deployment with Docker](#production-deployment-with-docker)
    - [Prerequisites](#prerequisites-1)
    - [Deployment Steps](#deployment-steps)

---

## Tech Stack

This is a monorepo project built with the following core technologies:

- **Frontend**: React, TypeScript, Vite, Tailwind CSS, Shadcn
- **Backend**: Express.js, TypeScript, MongoDB, Mongoose
- **Build & Tooling**: pnpm Workspaces, ESLint, Prettier
- **Deployment**: GitHub Runners, Docker, Nginx

---

## Prerequisites

Before you begin, ensure you have the following tools installed on your system.

1.  **Node.js (v22)**: If you have multiple Node.js version, it's recommended to use a version manager like [nvm-windows](https://github.com/coreybutler/nvm-windows). If you do install nvm, you must uninstall any existing Node.js installations to avoid conflicts.
2.  **pnpm**: Used for fast and efficient package management. Install it globally via npm:
    ```bash
    npm install -g pnpm@latest
    ```
3. **MongoDB**: Used as the database. Install it [here](https://www.mongodb.com/try/download/community). Make sure you do not install it as a service! You may not need MongoDB Compass (the GUI) if you prefer the VSCode MongoDB extension.

---

## Development Setup

#### 1. Clone & Install Dependencies

Clone the repository to your local machine and run the install command from the **root** of the project. This single command will install all dependencies for the entire monorepo (`frontend`, `backend`, and root).

```bash
# Clone the repository (replace with your actual repo URL)
git clone <your-repository-url>
cd <your-repository-name>

# Install all dependencies
pnpm install
```

#### 2. VS Code Configuration

This repository includes a `.vscode/` directory with settings and extension recommendations to ensure a consistent development experience.

- **Extensions**: When you first open this project in VS Code, you should be prompted to install the recommended extensions. Please accept this prompt for the best experience.
- **Settings**: The `.vscode/settings.json` file contains project-specific settings for formatting (Prettier) and linting (ESLint) that will be applied automatically. You do not need to modify your global user settings.



#### 3. Playwright Installation (Required for Scraping)

Install Playwright browser dependencies (required for course scraping):

```bash
cd backend
pnpm exec playwright install
```

#### 4. Create MongoDB Data Folder

```bash
cd backend
mkdir db_data
```

#### 5. Scraping Courses (Optional)

To scrape course data, run:

```bash
cd backend
pnpm scrape:courses
```

---

---

## Available Scripts

The most important commands are available as pnpm scripts in the root `package.json`. Run these from the **root directory**.

- `pnpm dev`
  - Starts both the frontend and backend development servers in parallel.

- `pnpm build`
  - Builds both the frontend and backend applications for production.

- `pnpm type-check`
  - Runs the TypeScript compiler to check for type errors across the entire project.

- `pnpm lint`
  - Lints all code in the project using ESLint.

- `pnpm format`
  - Formats all code in the project using Prettier.

---

## Running for Development


Run both frontend and backend dev servers from the root:

```bash
pnpm dev
```

If you have issues, start each service in separate terminals:

```bash
# Terminal 1
cd backend
pnpm mongo

# Terminal 2
cd backend
pnpm dev

# Terminal 3
cd frontend
pnpm dev
```

To run the scraper, see step 5 above.

The frontend runs at `http://localhost:5173`, backend API at port `8050`.

**Tip:** In VS Code, press `Ctrl + Shift + B` to run the default build task (starts all dev servers and MongoDB).

---

## Production Deployment with Docker

This guide outlines how to build and run the application as a Docker container.

### Prerequisites

1.  **Docker**: The production server must have Docker installed.
2.  **Reverse Proxy (Nginx)**: A reverse proxy like Nginx must be installed and configured on the host server to forward traffic to the application container's port.

### Deployment Steps

From your project's root directory on the server, use Docker Compose to build and run the application:

```bash
docker compose -f infra/compose.yml up -d --build
```

This will build the image and start the container.

