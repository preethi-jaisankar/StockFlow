STOCKFLOW
API DOCUMENTATION

Project: StockFlow — Intelligent Inventory & Order Management System
Backend: Spring Boot REST API
Base URL: http://127.0.0.1:8081
API Version: v1

1. INTRODUCTION

This document describes the REST API provided by StockFlow.

The API supports:
- User registration and authentication.
- JWT access-token and refresh-token management.
- Role-based authorization.
- Product and category retrieval and management.
- Warehouse retrieval.
- Inventory operations.
- Customer order creation and lifecycle management.
- Application health monitoring.

All API paths use the /api/v1 prefix unless otherwise specified.

2. AUTHENTICATION

StockFlow uses JWT-based authentication.

Authentication endpoints:

POST /api/v1/auth/register
POST /api/v1/auth/login
POST /api/v1/auth/refresh
POST /api/v1/auth/logout

Registration request:

{
  "fullName": "John Smith",
  "email": "john@example.com",
  "password": "StrongPassword123"
}

Validation:
- Full name is required and limited to 150 characters.
- Email is required, must be valid, and is limited to 255 characters.
- Password is required and must contain 8 to 72 characters.

Login request:

{
  "email": "john@example.com",
  "password": "StrongPassword123"
}

Refresh request:

{
  "refreshToken": "YOUR_REFRESH_TOKEN"
}

Authentication response structure:

{
  "accessToken": "YOUR_ACCESS_TOKEN",
  "refreshToken": "YOUR_REFRESH_TOKEN",
  "tokenType": "Bearer",
  "expiresIn": 900
}

The expiresIn value represents the access-token lifetime in seconds.

Authenticated requests should include:

Authorization: Bearer YOUR_ACCESS_TOKEN

3. USER ROLES AND AUTHORIZATION

StockFlow implements role-based access control.

Supported roles:

ADMIN
MANAGER
STAFF
VIEWER

Access rules are implemented through Spring Security and method-level authorization.

The RolePermissions constants define the permissions for protected operations.

The endpoint authorization matrix below reflects the method-level restrictions identified in the controllers.

4. PRODUCT API

Base path:

/api/v1/products

GET /api/v1/products

Description:
Retrieve the product collection.

GET /api/v1/products/{id}

Description:
Retrieve a product by its UUID.

POST /api/v1/products

Description:
Create a product.

Authorization:
Manager permission.

Request structure:

{
  "sku": "ELEC-002",
  "name": "Bluetooth Speaker",
  "description": "Portable Bluetooth speaker",
  "categoryId": "CATEGORY_UUID",
  "unitPrice": 1499.00,
  "reorderLevel": 10,
  "active": true
}

PUT /api/v1/products/{id}

Description:
Update an existing product.

Authorization:
Manager permission.

Request body:
Uses the same ProductRequest structure as product creation.

DELETE /api/v1/products/{id}

Description:
Delete a product by its UUID.

Authorization:
Manager permission.

5. CATEGORY API

Base path:

/api/v1/categories

GET /api/v1/categories

Description:
Retrieve all product categories.

GET /api/v1/categories/{id}

Description:
Retrieve a category by its UUID.

6. WAREHOUSE API

Base path:

/api/v1/warehouses

GET /api/v1/warehouses

Description:
Retrieve all warehouses.

GET /api/v1/warehouses/{id}

Description:
Retrieve a warehouse by its UUID.

7. INVENTORY API

Base path:

/api/v1/inventory

GET /api/v1/inventory

Description:
Retrieve inventory information.

POST /api/v1/inventory

Description:
Create an inventory record.

Authorization:
Staff permission.

Request structure:

{
  "productId": "PRODUCT_UUID",
  "warehouseId": "WAREHOUSE_UUID",
  "quantity": 100
}

PUT /api/v1/inventory/{id}

Description:
Update an inventory record's quantity.

Authorization:
Staff permission.

Request structure:

{
  "quantity": 120
}

DELETE /api/v1/inventory/{id}

Description:
Delete an inventory record by its UUID.

Authorization:
Staff permission.

8. ORDER API

Base path:

/api/v1/orders

POST /api/v1/orders

Description:
Create a customer order.

Authorization:
Staff permission.

Request structure:

{
  "customerName": "John Smith",
  "customerEmail": "john@example.com",
  "warehouseId": "WAREHOUSE_UUID",
  "notes": "Deliver carefully",
  "items": [
    {
      "productId": "PRODUCT_UUID",
      "quantity": 2
    }
  ]
}

GET /api/v1/orders

Description:
Retrieve the order collection.

Authorization:
Viewer permission.

GET /api/v1/orders/{id}

Description:
Retrieve an order by its UUID.

Authorization:
Viewer permission.

PATCH /api/v1/orders/{id}/status

Description:
Update the status of an order.

Authorization:
Manager permission.

Request structure:

{
  "status": "CONFIRMED"
}

Order lifecycle:

PENDING
CONFIRMED
PROCESSING
SHIPPED
DELIVERED

The application also supports order cancellation and associated inventory restoration as implemented in the backend.

9. ORDER RESPONSE STRUCTURE

The OrderResponse contains:

- id
- orderNumber
- customerName
- customerEmail
- warehouseId
- warehouseName
- status
- totalAmount
- notes
- items
- createdAt
- updatedAt

Each order item contains:

- id
- productId
- productName
- productSku
- quantity
- unitPrice
- lineTotal

Example response structure:

{
  "id": "ORDER_UUID",
  "orderNumber": "ORDER_NUMBER",
  "customerName": "John Smith",
  "customerEmail": "john@example.com",
  "warehouseId": "WAREHOUSE_UUID",
  "warehouseName": "Main Warehouse",
  "status": "PENDING",
  "totalAmount": 2998.00,
  "notes": "Deliver carefully",
  "items": [
    {
      "id": "ITEM_UUID",
      "productId": "PRODUCT_UUID",
      "productName": "Bluetooth Speaker",
      "productSku": "ELEC-002",
      "quantity": 2,
      "unitPrice": 1499.00,
      "lineTotal": 2998.00
    }
  ],
  "createdAt": "TIMESTAMP",
  "updatedAt": "TIMESTAMP"
}

10. APPLICATION STATUS AND HEALTH

GET /api/v1/status

Description:
Returns application status information.

GET /actuator/health

Description:
Returns the Spring Boot Actuator health status.

11. HTTP METHODS

GET
Retrieve resources.

POST
Create resources or execute operations.

PUT
Replace or update an existing resource.

PATCH
Partially update a resource.

DELETE
Delete a resource.

12. COMMON HTTP STATUS CODES

200 OK
Request completed successfully.

201 Created
Resource created successfully, when returned by the endpoint.

400 Bad Request
Request validation or malformed request failure.

401 Unauthorized
Authentication is missing or invalid.

403 Forbidden
Authenticated user does not have sufficient permissions.

404 Not Found
Requested resource does not exist.

500 Internal Server Error
Unexpected server-side failure.

Actual response codes depend on the controller and exception-handler implementation.

13. ERROR HANDLING

StockFlow uses centralized exception handling through its backend exception-handling layer.

The API uses HTTP error responses for request validation, authentication, authorization, missing resources, and unexpected server failures.

14. API TESTING

The endpoints can be tested using:
- Postman
- Bruno
- curl
- Browser for accessible GET endpoints

For protected endpoints:
1. Register or log in.
2. Obtain an access token.
3. Include the Bearer token in the Authorization header.
4. Send the required request.
5. Verify the response and resulting application state.

15. SECURITY

- JWT-based authentication.
- Refresh-token support.
- Role-based access control.
- Request validation on authentication DTOs.
- Environment-based secret configuration.
- Database credentials excluded from version control.
- HTTPS recommended for public deployments.

16. API DOCUMENTATION STATUS

This document describes the API routes and request/response structures identified in the StockFlow backend implementation.

Some response details and HTTP status codes depend on the corresponding controller, service, and exception-handler implementation.

For the latest implementation, refer to the backend source code.


## Additional Verified Backend Endpoints

The following endpoints are implemented in the backend controllers.

### Product Management
- POST `/api/v1/products/with-inventory`

### Inventory Operations
- POST `/api/v1/inventory/adjustments`
- POST `/api/v1/inventory/transfers`
- GET `/api/v1/inventory/movements`

### Category Management
- POST `/api/v1/categories`
- PUT `/api/v1/categories/{id}`
- DELETE `/api/v1/categories/{id}`

### Warehouse Management
- POST `/api/v1/warehouses`
- PUT `/api/v1/warehouses/{id}`
- DELETE `/api/v1/warehouses/{id}`

These routes require authentication and the appropriate role-based permissions as configured in the backend.

ADDITIONAL VERIFIED BACKEND ENDPOINTS

Administrative Dashboard

GET /api/v1/admin/dashboard
Authorization: ADMIN

Inventory Adjustments and Transfers

POST /api/v1/inventory/adjustments
Authorization: STAFF

POST /api/v1/inventory/transfers
Authorization: STAFF

Inventory Movement History

GET /api/v1/inventory/movements
Authorization: VIEWER

Category Management

POST /api/v1/categories
Authorization: MANAGER

PUT /api/v1/categories/{id}
Authorization: MANAGER

DELETE /api/v1/categories/{id}
Authorization: MANAGER

Warehouse Management

POST /api/v1/warehouses
Authorization: MANAGER

PUT /api/v1/warehouses/{id}
Authorization: MANAGER

DELETE /api/v1/warehouses/{id}
Authorization: MANAGER

Product Management

POST /api/v1/products/with-inventory
Authorization: MANAGER

Inventory Management

GET /api/v1/inventory/warehouse/{warehouseId}
GET /api/v1/inventory/product/{productId}
