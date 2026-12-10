# ToDo

A small portfolio ToDo app with an ASP.NET Core Web API and a React + TypeScript frontend. This milestone is the project skeleton: the API exposes a health check, and the frontend shows that status. Todo CRUD comes next.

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

SQLite is configured through `ConnectionStrings:DefaultConnection` (`todo.db`). The context is registered and ready for Todo entities; the database file is created when the app first uses it.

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
