
# StockFlow

### Intelligent Inventory & Order Management System

StockFlow is a full-stack inventory and order management platform
designed to address real-world warehouse operations, inventory
consistency, concurrent transactions, and intelligent demand forecasting.

## Project Status

Under active development.

## Technology Stack

### Backend

- Java 21
- Spring Boot
- Spring Security
- Spring Data JPA
- Hibernate
- Gradle
- Flyway
- Spring Boot Actuator

### Frontend

- React
- TypeScript
- Vite
- Tailwind CSS
- TanStack Query
- Axios
- React Router
- Lucide React
- Recharts
- Zustand
- React Hook Form
- Zod

### Database and Infrastructure

- PostgreSQL 17
- Redis 7.4
- Docker
- Docker Compose

### Testing

- JUnit 5
- Spring Boot Test
- Testcontainers
- ESLint
- TypeScript Compiler

## Architecture

StockFlow follows a modular monolith architecture.

    React + TypeScript
            |
         REST API
            |
    Spring Boot + Java 21
          /    \
    PostgreSQL  Redis

## Implemented Features

- Spring Boot backend foundation
- React and TypeScript frontend
- PostgreSQL database integration
- Redis infrastructure
- Flyway database migrations
- Initial Spring Security configuration
- REST API status endpoint
- Application health monitoring
- Responsive dashboard foundation
- Automatic system status refresh
- Frontend and backend integration
- Testcontainers-based application startup testing

## Planned Features

- JWT authentication
- Role-based access control
- Product management
- Multi-warehouse management
- Inventory tracking
- Stock movement history
- Concurrent inventory transactions
- Overselling prevention
- Order management
- Idempotent order processing
- Demand forecasting
- Intelligent reorder recommendations
- Low-stock alerts
- Analytics dashboard
- Audit logging
- CI/CD automation
- Containerized application deployment

## Project Structure

    StockFlow/
    |-- backend/
    |-- frontend/
    |-- docs/
    |-- infrastructure/
    |-- compose.yaml
    |-- .env.example
    |-- .gitignore
    |-- README.md

## Local Development

### Prerequisites

- Java 21
- Node.js
- npm
- Docker Desktop
- Git

### Environment Configuration

Copy .env.example to .env and configure a strong
local PostgreSQL password.

Never commit the .env file.

### Start Infrastructure

    docker compose up -d

### Start Backend

From the backend directory, configure JAVA_HOME
and load POSTGRES_PASSWORD from the local .env file.

    .\gradlew.bat bootRun

Backend URL:

    http://127.0.0.1:8081

### Start Frontend

From the frontend directory:

    npm ci
    npm run dev

Frontend URL:

    http://127.0.0.1:5173

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/v1/status | Application status |
| GET | /actuator/health | Application health |

## Testing

Backend:

    .\gradlew.bat test

Frontend:

    npm run lint
    npm run build

## Development Progress

- [x] Development environment
- [x] Backend foundation
- [x] Database infrastructure
- [x] Frontend foundation
- [x] Full-stack connectivity
- [x] Initial dashboard
- [x] Application startup test
- [ ] Authentication and authorization
- [ ] Product and warehouse management
- [ ] Inventory and order management
- [ ] Forecasting and analytics
- [ ] Comprehensive automated testing
- [ ] Production deployment

## Author

Preethi J

Developed as a software engineering portfolio project.
