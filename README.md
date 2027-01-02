# StockFlow

## Project Overview

**StockFlow ΓÇö Intelligent Inventory & Order Management System**

A full-stack inventory and order management application built using Java, Spring Boot, React, PostgreSQL, Redis and Docker.

### Latest Project Enhancements ΓÇö December 28, 2026

The latest development update includes:

- Role-based access control for ADMIN, MANAGER, STAFF and VIEWER.
- JWT authentication with access-token refresh and logout.
- Product, category and warehouse management.
- Inventory operations with concurrency protection.
- Transactional order processing with stock deduction and restoration.
- Inventory movement audit history and user attribution.
- Improved warehouse and category validation.
- Docker-based production-style deployment.
- Backend automated tests and frontend lint/build verification.

### Technology Stack

| Layer | Technologies |
|---|---|
| Backend | Java 21, Spring Boot |
| Frontend | React, TypeScript, Vite |
| Database | PostgreSQL 17 |
| Cache | Redis 7.4 |
| Security | Spring Security, JWT, RBAC |
| Database migrations | Flyway |
| Build tools | Gradle, npm |
| Deployment | Docker, Docker Compose |

### Engineering Highlights

- Transactional inventory and order workflows.
- Pessimistic locking for inventory concurrency control.
- Consistent stock updates during order creation and cancellation.
- Role-based endpoint authorization.
- Environment-based secret configuration.
- Audit trail for inventory movements.

### Development Verification

- Backend: `.\gradlew.bat clean test`
- Frontend: `npm run lint`
- Frontend production build: `npm run build`
- Application health: `/actuator/health`

**Latest GitHub commit:** `61ef8f7`
**Branch:** `main`

---

StockFlow
Intelligent Inventory & Order Management System

A full-stack inventory and order management application designed to manage products, warehouses, stock levels, and customer orders through a centralized platform.

PROJECT OVERVIEW

StockFlow combines a Spring Boot REST API with a React and TypeScript frontend, backed by PostgreSQL and Redis. It provides authentication, role-based access control, inventory operations, order processing, analytics, and Docker-based deployment.

TECHNOLOGY STACK

Backend: Java 21, Spring Boot, Spring Security
Frontend: React 19, TypeScript, Vite
Styling: Tailwind CSS
Database: PostgreSQL 17
Caching: Redis 7
Authentication: JWT and refresh tokens
Database migrations: Flyway
Frontend data management: TanStack React Query and Axios
Containerization: Docker, Docker Compose and Nginx
Build tools: Gradle and npm

FEATURES

Authentication and Security
- User registration and login
- JWT-based authentication
- Refresh-token management
- Role-based access control
- Protected API endpoints

Product Management
- Create and manage products
- Product categories
- SKU-based product identification
- Product pricing and reorder levels
- Active and inactive product status

Warehouse and Inventory Management
- Warehouse management
- Inventory tracking by product and warehouse
- Opening stock management
- Stock quantity updates
- Reorder-level information

Order Management
- Create customer orders
- Associate orders with warehouses and products
- Calculate order totals
- Track order status through PENDING, CONFIRMED, PROCESSING, SHIPPED and DELIVERED
- Order cancellation and inventory restoration

Analytics
- Inventory and order overview
- Dashboard metrics
- CSV data export

Deployment
- Multi-stage Docker builds
- Containerized backend and frontend
- PostgreSQL and Redis containers
- Nginx reverse proxy
- Persistent Docker volumes
- Environment-based configuration

SYSTEM ARCHITECTURE

User / Browser
     |
     v
React and TypeScript Frontend
     |
     v
Nginx Reverse Proxy
     |
     v
Spring Boot REST API
     |
     +------------------+
     |                  |
     v                  v
PostgreSQL             Redis
Database               Cache

PROJECT STRUCTURE

StockFlow/
    backend/
    frontend/
    docs/
    infrastructure/
    compose.yaml
    docker-compose.yml
    .env.example
    .gitignore
    README.md

PREREQUISITES

- Java 21
- Node.js 24
- npm
- PostgreSQL
- Redis
- Docker Desktop
- Docker Compose

DOCKER DEPLOYMENT

Create a .env.production file using .env.example as a template.

Replace placeholder values with strong, unique credentials.

Build and start the containers:

docker compose -f .\docker-compose.yml --env-file .\.env.production -p stockflow-prod up -d --build

Application URL:

http://localhost:8085

Check container status:

docker compose -f .\docker-compose.yml --env-file .\.env.production -p stockflow-prod ps

Backend health endpoint:

http://localhost:8085/actuator/health

BACKEND DEVELOPMENT

From the backend directory:

.\gradlew.bat clean test
.\gradlew.bat bootRun

FRONTEND DEVELOPMENT

From the frontend directory:

npm install
npm run dev

Frontend development URL:

http://localhost:5173

API ENDPOINTS

/api/v1/status       - Application status
/api/v1/auth/register - User registration
/api/v1/auth/login    - User login
/api/v1/auth/refresh  - Refresh access token
/api/v1/auth/logout  - Logout
/api/v1/products     - Product management
/api/v1/categories   - Product categories
/api/v1/warehouses   - Warehouse management
/api/v1/inventory    - Inventory operations
/api/v1/orders       - Order management
/actuator/health     - Application health

TESTING

Backend:

.\gradlew.bat clean test

Frontend:

npm run lint
npm run build

SECURITY

- Keep .env and .env.production out of version control.
- Never commit database passwords, JWT secrets, access tokens or private credentials.
- Use unique secrets for each environment.
- Restrict access to production infrastructure.
- Configure HTTPS before exposing the application publicly.

DEPLOYMENT STATUS

StockFlow is successfully deployed to cloud infrastructure.

Frontend: React application hosted on Render.
Backend: Spring Boot REST API hosted on Render.
Database: PostgreSQL hosted on Neon.
Communication: HTTPS.
Production health endpoint: /actuator/health
Application status: RUNNING.

PRODUCTION URLS

Frontend:
https://stockflow-frontend-ej9d.onrender.com

Backend:
https://stockflow-backend-ej9d.onrender.com

AUTHOR

Preethi J

Developed as a software engineering portfolio project.

SYSTEM ARCHITECTURE

The following diagram illustrates the StockFlow application architecture and its main components.

![StockFlow System Architecture](docs/architecture.png)


DOCUMENTATION REFERENCES

API Documentation:
docs/API_DOCUMENTATION.md

System Architecture:
docs/architecture.md

Database Schema:
docs/database-schema.md

Technical Documentation:
docs/STOCKFLOW_TECHNICAL_DOCUMENTATION.md

System Architecture Diagram:
docs/architecture.png

