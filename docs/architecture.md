STOCKFLOW — SYSTEM ARCHITECTURE

1. PROJECT OVERVIEW

StockFlow is an Intelligent Inventory and Order Management System developed using Java, Spring Boot, React, TypeScript and PostgreSQL.

The application provides product management, category management, warehouse management, inventory tracking, stock adjustments, warehouse transfers, order processing and analytics.

2. TECHNOLOGY STACK

Frontend:
React 19
TypeScript
Vite
Tailwind CSS
Axios
TanStack React Query

Backend:
Java 21
Spring Boot
Spring Security
JWT Authentication
Spring Data

Database:
PostgreSQL
Flyway

Infrastructure:
Docker
Redis
Render
Neon

3. SYSTEM ARCHITECTURE

User / Browser
      |
      v
React Frontend
      |
      v
Axios API Client
      |
      | HTTPS / REST / JSON
      v
Spring Boot REST API
      |
      v
Spring Security and JWT
      |
      v
Controller Layer
      |
      v
Service Layer
      |
      v
Repository Layer
      |
      v
PostgreSQL Database

4. FRONTEND ARCHITECTURE

The frontend is developed using React and TypeScript.

Responsibilities:

- User authentication and session management.
- Dashboard and analytics.
- Product and category management.
- Warehouse management.
- Inventory management.
- Stock adjustments.
- Warehouse transfers.
- Order management.
- Inventory movement history.
- Communication with backend REST APIs.

5. BACKEND ARCHITECTURE

The backend follows a layered architecture.

Controller Layer:

Handles incoming HTTP requests and returns API responses.

Main controllers:

AdminController
AuthController
CategoryController
InventoryController
InventoryCrudController
InventoryMovementController
OrderController
ProductController
StatusController
WarehouseController

Service Layer:

Contains business logic for authentication, products, categories, warehouses, inventory, transfers, orders and inventory auditing.

Repository Layer:

Handles database operations using Spring Data repositories.

6. SECURITY ARCHITECTURE

StockFlow uses Spring Security and JWT authentication.

Authentication process:

1. User registers or logs in.
2. Backend validates credentials.
3. Authentication service issues access and refresh tokens.
4. Frontend uses the access token for authenticated requests.
5. Backend validates the token.
6. Role-based authorization controls access.

Supported roles:

ADMIN — Administrative access.
MANAGER — Management operations.
STAFF — Inventory and order operations.
VIEWER — Read-only access.

7. DATABASE ARCHITECTURE

PostgreSQL stores application data.

Main database tables:

users
roles
user_roles
refresh_tokens
warehouses
categories
products
inventory
orders
order_items
inventory_movements
system_metadata

Flyway manages database schema migrations from V1 to V5.

8. INVENTORY AUDIT ARCHITECTURE

Inventory movements maintain a history of stock changes.

Audit information includes:

- Product reference.
- Warehouse reference.
- Movement type.
- Previous quantity.
- Updated quantity.
- Quantity difference.
- Reason for movement.
- User who performed the operation.
- Reference information.
- Timestamp.

9. CLOUD DEPLOYMENT

Frontend:
Hosted on Render.

Backend:
Spring Boot REST API hosted on Render.

Database:
PostgreSQL hosted on Neon.

Communication:
HTTPS.

Production frontend:
https://stockflow-frontend-ej9d.onrender.com

Production backend:
https://stockflow-backend-ej9d.onrender.com

Health endpoint:
/actuator/health

10. SECURITY CONSIDERATIONS

- JWT-based authentication.
- Role-based access control.
- Password hashing.
- Protected REST endpoints.
- Environment-based configuration.
- Database credentials stored outside source control.
- Unique secrets for different environments.
- HTTPS for production communication.
- Restricted production infrastructure access.

11. CONCLUSION

StockFlow demonstrates a full-stack inventory and order management application with secure authentication, role-based authorization, inventory tracking, database auditing and cloud deployment.

Project: StockFlow — Intelligent Inventory & Order Management System

Author: Preethi J
