# ToDo

[![CI](https://github.com/Alexander-Karlsson/todo-app-dotnet-react/actions/workflows/ci.yml/badge.svg)](https://github.com/Alexander-Karlsson/todo-app-dotnet-react/actions/workflows/ci.yml)

A small full-stack to-do list. An ASP.NET Core API stores tasks in SQLite, and a React app adds, completes, edits, and deletes them. The project is a portfolio piece: a typed HTTP API, a typed UI, and tests on both sides.

![The ToDo app with a healthy API, two active tasks, one completed task, and filters](docs/screenshot.png)

## Features

- Add a task, mark it complete or active, rename it in place, and delete it.
- Filter by all, active, or completed, and show how many tasks are left.
- Keep the newest task at the top, with the date it was added or completed.
- Require a title, trim it, and limit it to 200 characters, both in the form and in the API.
- Show loading, empty, and error states, and retry a failed load.
- Show whether the API health check is healthy or unavailable.
- Surface validation errors from `application/problem+json` on the form or the task.
- Use the keyboard: Enter adds or saves, Escape cancels an edit, and focus moves to the title when a validation message appears.

## Tech stack

- **Backend:** .NET 10, ASP.NET Core, Entity Framework Core, SQLite, OpenAPI with Swagger UI, xUnit
- **Frontend:** React, TypeScript, Vite, Vitest, React Testing Library, ESLint
- **CI:** GitHub Actions, with a NuGet cache and an npm cache

## Architecture

The browser talks only to the API. A small fetch client in the React app calls `/api/todos` and `/api/health`. The base URL is `VITE_API_BASE_URL`, and it falls back to `http://localhost:5080` when that variable is unset. The API allows the Vite dev server origin (`http://localhost:5173`) through CORS.

Todos are stored in SQLite (`todo.db` in the API project directory). In Development the API applies EF Core migrations when the process starts. The list is newest first. SQLite cannot `ORDER BY` a `DateTimeOffset`, so the API loads the rows and sorts them in memory.

The xUnit tests host the API with `WebApplicationFactory` and a private in-memory SQLite database, so cases do not share rows. The Vitest tests mock `fetch` and do not need a running API.

### Project structure

```text
.
├── global.json                 # .NET SDK 10.0.100, roll forward to the latest 10.0 feature band
├── backend/
│   ├── TodoApp.slnx
│   ├── TodoApp.Api/            # controllers, EF Core model, migrations
│   └── TodoApp.Api.Tests/      # xUnit tests against the HTTP API
├── frontend/
│   └── src/
│       ├── api/                # fetch client, health, todos
│       ├── components/         # list, form, filters, task row, health
│       ├── model.ts            # title rules and filter copy
│       └── App.test.tsx        # UI tests
└── docs/screenshot.png
```

## API

JSON uses camelCase property names. Validation failures and missing todos return `application/problem+json`.

| Method | Path | Success | Errors |
| --- | --- | --- | --- |
| `GET` | `/api/health` | 200 `{ "status": "Healthy" }` | |
| `GET` | `/api/todos` | 200 array of todos, newest first | |
| `GET` | `/api/todos/{id}` | 200 todo | 404 |
| `POST` | `/api/todos` | 201 todo and a `Location` header | 400 |
| `PUT` | `/api/todos/{id}` | 200 updated todo | 400, 404 |
| `DELETE` | `/api/todos/{id}` | 204 | 404 |

Create body:

```json
{ "title": "Buy milk" }
```

Update body. Both fields are required:

```json
{ "title": "Buy milk", "isCompleted": true }
```

Todo resource:

```json
{
  "id": 1,
  "title": "Buy milk",
  "isCompleted": false,
  "createdAt": "2026-12-10T22:00:00+00:00",
  "completedAt": null
}
```

`title` is required. The API trims it and rejects empty or whitespace-only values. The maximum length is 200 characters. `createdAt` is set by the server. `completedAt` is set when a todo is marked complete and cleared when it is marked incomplete.

## Run locally

### Prerequisites

- [.NET 10 SDK](https://dotnet.microsoft.com/download). `global.json` requests SDK `10.0.100` and rolls forward to the latest 10.0 feature band.
- [Node.js 22+](https://nodejs.org/) (npm included).

### Backend

```bash
cd backend
dotnet run --project TodoApp.Api
```

- API: http://localhost:5080
- Health: http://localhost:5080/api/health
- Swagger UI (Development): http://localhost:5080/swagger
- OpenAPI document: http://localhost:5080/openapi/v1.json

SQLite is configured through `ConnectionStrings:DefaultConnection`. In Development the API applies migrations on startup. For any other environment, apply them from the `backend` directory:

```bash
dotnet tool install --global dotnet-ef
dotnet ef database update --project TodoApp.Api
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The app is served at http://localhost:5173. Start the API first so the list and the health indicator can load.

Copy `frontend/.env.example` to `frontend/.env` to point `VITE_API_BASE_URL` at a different API. Change `Cors:AllowedOrigins` in `backend/TodoApp.Api/appsettings.json` if the frontend origin is not `http://localhost:5173`.

## Tests

[GitHub Actions](.github/workflows/ci.yml) runs these checks on every push to `main` and on pull requests. The backend job uses the SDK from `global.json`. The frontend job uses Node.js 22.

Backend, from `backend`:

```bash
dotnet restore TodoApp.slnx
dotnet build TodoApp.slnx --no-restore
dotnet test TodoApp.slnx --no-build
```

The tests cover health, CORS for the Vite origin, and todo CRUD: blank and oversized titles, 404s, newest-first order, and a separate database per test host.

Frontend, from `frontend`:

```bash
npm ci
npm run lint
npm test
npm run build
```

`npm test` runs Vitest and React Testing Library. Those tests mock `fetch` and cover loading, empty and error states, adding, client and API validation, toggling, inline edit, delete, and filtering. `npm run build` typechecks the project and produces the production bundle.

## What I learned

- How a .NET API and a Vite app share one repo: CORS for the dev server, and a base URL the UI can override without a code change.
- EF Core migrations on SQLite, and the practical limit that `DateTimeOffset` cannot be ordered in SQL, so the newest-first sort is done in memory after the query.
- Using Problem Details as the error shape, and reading `title`, `detail`, and `errors` in the UI.
- Hosting the real API in xUnit with `WebApplicationFactory` and a private in-memory database, and keeping the UI tests fast by mocking `fetch`.

### Possible next steps

- Remember the selected filter in the URL.
- Add an account when each person should have their own list.
- Publish the API and the built frontend, and set `VITE_API_BASE_URL` to the deployed API.
