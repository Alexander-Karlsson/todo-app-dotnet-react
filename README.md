# ToDo

A small portfolio ToDo app with an ASP.NET Core Web API and a React + TypeScript frontend. The API stores todos in SQLite and exposes CRUD under `/api/todos`. The frontend shows the API health status; the todo UI is a later milestone.

## Tech stack

- **Backend:** .NET 10 (current LTS), ASP.NET Core, Entity Framework Core, SQLite, OpenAPI with Swagger UI, xUnit
- **Frontend:** React, TypeScript, Vite, ESLint

## Prerequisites

- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- [Node.js 22+](https://nodejs.org/) (npm included)

## Run the backend

```bash
cd backend
dotnet run --project TodoApp.Api
```

- API: http://localhost:5080
- Health: http://localhost:5080/api/health
- Swagger UI (Development): http://localhost:5080/swagger
- OpenAPI document: http://localhost:5080/openapi/v1.json

SQLite is configured through `ConnectionStrings:DefaultConnection` (`todo.db` in the API project directory). In Development the API applies EF Core migrations on startup, so the schema is created or updated when the process starts. For any other environment, apply the migrations from the `backend` directory:

```bash
dotnet tool install --global dotnet-ef
dotnet ef database update --project TodoApp.Api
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

## Run the frontend

```bash
cd frontend
npm install
npm run dev
```

The app is served at http://localhost:5173. It calls `GET /api/health` and shows the status.

The API base URL comes from `VITE_API_BASE_URL`. When that variable is unset, the client uses `http://localhost:5080`. Copy `.env.example` to `.env` to point at a different API.

The API allows the Vite dev server origin (`http://localhost:5173`) via CORS. Change `Cors:AllowedOrigins` in `backend/TodoApp.Api/appsettings.json` if the frontend origin is different.

## Tests and checks

Backend:

```bash
cd backend
dotnet build
dotnet test
```

Frontend:

```bash
cd frontend
npm run lint
npm run build
```
