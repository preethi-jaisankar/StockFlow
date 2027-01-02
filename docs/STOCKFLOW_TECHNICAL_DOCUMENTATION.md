STOCKFLOW
Technical Project Documentation

Project Name
StockFlow â€” Intelligent Inventory & Order Management System

Author
Preethi J

Project Overview
StockFlow is a full-stack inventory and order management application designed to manage products, warehouses, stock levels, and customer orders through a centralized system.

The application uses a Spring Boot REST API, a React and TypeScript frontend, PostgreSQL for persistent storage, and Redis for supporting infrastructure.

1. Technology Stack

Backend
- Java 21
- Spring Boot
- Spring Security
- Spring Data JPA
- Gradle
- JWT-based authentication

Frontend
- React
- TypeScript
- Vite
- Tailwind CSS
- TanStack React Query
- Axios
- Lucide React

Database and Infrastructure
- PostgreSQL 17
- Redis 7
- Docker
- Docker Compose
- Nginx

2. System Architecture

The application follows a client-server architecture.

Frontend
The React application provides the user interface for authentication, product management, warehouse management, inventory operations, orders, and analytics.

Backend
The Spring Boot application exposes REST API endpoints and handles business logic, authentication, authorization, validation, and database operations.

Database
PostgreSQL stores application data, including users, roles, products, warehouses, inventory, and orders.

Cache and Supporting Services
Redis is included as supporting infrastructure.

Deployment
Docker Compose coordinates the application containers. Nginx serves the frontend and handles frontend-to-backend routing.

3. Main Application Modules

Authentication and Authorization
- User registration and login.
- JWT access-token authentication.
- Refresh-token support.
- Logout functionality.
- Role-based access control.

User roles
- ADMIN
- MANAGER
- STAFF
- VIEWER

Product Management
- View products.
- Create products.
- Manage product information.
- Associate products with categories.
- Configure reorder levels.
- Maintain product active status.

Warehouse Management
- Manage warehouse information.
- Maintain warehouse codes and addresses.
- Associate inventory with warehouses.

Inventory Management
- View inventory records.
- Track product quantities.
- Maintain stock information.
- Support inventory operations.

Order Management
- Create customer orders.
- Track order status.
- Manage order lifecycle transitions.
- Restore inventory when an order is cancelled, as implemented in the backend.

Order lifecycle
PENDING â†’ CONFIRMED â†’ PROCESSING â†’ SHIPPED â†’ DELIVERED

Analytics
- Provide inventory and order-related information through the application analytics functionality.

4. Authentication and Security

StockFlow uses Spring Security and JWT-based authentication.

Authentication endpoints are provided under:

/api/v1/auth

The authentication implementation includes:
- User registration.
- User login.
- Access-token generation.
- Refresh-token handling.
- Logout.
- Password validation.
- Role-based authorization.

Access tokens are short-lived. Refresh tokens are stored in hashed form in the database.

Role-based permissions restrict protected operations according to the user's assigned role.

Security practices
- Environment variables are used for sensitive configuration.
- Database passwords and JWT secrets are excluded from version control.
- Environment-specific secrets should be unique.
- Public deployments should use HTTPS.
- Production credentials should never be committed to Git.

5. Database Design

Database: PostgreSQL

Flyway manages database schema migrations.

The application database includes the following tables:

Authentication
- users
- roles
- user_roles
- refresh_tokens

System
- system_metadata

Inventory
- warehouses
- categories
- products
- inventory

Additional tables support the order-management functionality.

Database migrations are maintained in the backend resources under the Flyway migration directory.

6. API Reference

Base URL for local backend development:

http://127.0.0.1:8081

Application status
/api/v1/status

Authentication
/api/v1/auth/register
/api/v1/auth/login
/api/v1/auth/refresh
/api/v1/auth/logout

Product management
/api/v1/products

Categories
/api/v1/categories

Warehouse management
/api/v1/warehouses

Inventory operations
/api/v1/inventory

Order management
/api/v1/orders

Application health
/actuator/health

Protected endpoints require appropriate authentication and authorization.

7. Local Development Setup

Prerequisites
- Java 21
- Node.js and npm
- PostgreSQL
- Redis
- Docker Desktop
- Git

Backend setup

Open PowerShell and run:

Set-Location "C:\Users\Preethi Reddy J\StockFlow\backend"

Run backend tests:

.\gradlew.bat clean test

Start the backend:

.\gradlew.bat bootRun

Backend development URL:

http://127.0.0.1:8081

Frontend setup

Open another PowerShell terminal and run:

Set-Location "C:\Users\Preethi Reddy J\StockFlow\frontend"

Install dependencies:

npm install

Start the frontend:

npm run dev

Frontend development URL:

http://localhost:5173

8. Docker Deployment

StockFlow includes Docker configuration for a production-style local deployment.

Before starting the containers:

1. Create a .env.production file using .env.example as a template.
2. Replace placeholder values with strong, unique credentials.
3. Keep the environment file private and outside version control.

Build and start the application:

docker compose -f .\docker-compose.yml --env-file .\.env.production -p stockflow-prod up -d --build

Check container status:

docker compose -f .\docker-compose.yml --env-file .\.env.production -p stockflow-prod ps

Application URL:

http://localhost:8081

Backend health endpoint:

http://localhost:8081/actuator/health

Stop the deployment:

docker compose -f .\docker-compose.yml --env-file .\.env.production -p stockflow-prod down

9. Testing and Quality Checks

Backend tests:

Set-Location "C:\Users\Preethi Reddy J\StockFlow\backend"
.\gradlew.bat clean test

Frontend lint:

Set-Location "C:\Users\Preethi Reddy J\StockFlow\frontend"
npm run lint

Frontend production build:

npm run build

Health verification:

http://localhost:8081/actuator/health

10. Repository Structure

StockFlow/
    backend/
        src/
        build.gradle
        gradlew.bat
        Dockerfile

    frontend/
        src/
        public/
        package.json
        Dockerfile
        nginx.conf

    docs/
        STOCKFLOW_TECHNICAL_DOCUMENTATION.md

    infrastructure/

    .env.example
    .gitignore
    docker-compose.yml
    README.md

11. Deployment Status

StockFlow is successfully deployed to cloud infrastructure.

Production Infrastructure:
- Frontend: React application hosted on Render.
- Backend: Spring Boot REST API hosted on Render.
- Database: PostgreSQL hosted on Neon.
- Communication: HTTPS.
- CI/CD: GitHub Actions workflow.

Production URLs:

Frontend:
https://stockflow-frontend-ej9d.onrender.com

Backend:
https://stockflow-backend-ej9d.onrender.com

Production Health:
- Application status: RUNNING.
- Backend health endpoint: /actuator/health.
- Production frontend and backend availability verified.
- Production API functionality tested.

12. Future Enhancements

Potential future improvements include:
- Expanded automated integration and end-to-end testing.
- Advanced inventory forecasting capabilities.
- Enhanced analytics and business intelligence.
- Monitoring and centralized logging.
- Performance optimization and scalability improvements.
- Additional notification and alerting capabilities.
13. Project Purpose

StockFlow demonstrates full-stack software engineering skills, including REST API development, backend architecture, database management, authentication, authorization, frontend development, containerization, and deployment workflows.

The project is developed as a software engineering portfolio project.
