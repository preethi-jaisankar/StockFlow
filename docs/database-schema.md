StockFlow — Database Schema Documentation

1. Database Overview

StockFlow uses PostgreSQL as its primary relational database.

Database: PostgreSQL
Migration Tool: Flyway
Primary Key Strategy: UUID and identity columns
Timestamp Storage: TIMESTAMPTZ

2. Database Tables

| Table | Purpose |
|---|---|
| system_metadata | Stores application and schema metadata |
| users | Stores user account information |
| roles | Stores application roles |
| user_roles | Maps users to roles |
| refresh_tokens | Stores hashed refresh tokens |
| warehouses | Stores warehouse information |
| categories | Stores product categories |
| products | Stores product information |
| inventory | Stores product quantities by warehouse |
| orders | Stores customer orders |
| order_items | Stores individual order items |
| inventory_movements | Stores inventory movement audit history |

3. Entity Relationships

users → user_roles
roles → user_roles
users → refresh_tokens
categories → products
products → inventory
warehouses → inventory
warehouses → orders
users → orders
orders → order_items
products → order_items
products → inventory_movements
warehouses → inventory_movements

4. Table Structures

4.1 system_metadata

| Column | Data Type | Description |
|---|---|---|
| metadata_key | VARCHAR(100) | Primary key |
| metadata_value | VARCHAR(255) | Metadata value |
| created_at | TIMESTAMPTZ | Creation timestamp |

Stores application name, schema version and database initialization status.

4.2 users

| Column | Data Type | Description |
|---|---|---|
| id | UUID | Primary key |
| full_name | VARCHAR(150) | User's full name |
| email | VARCHAR(255) | Unique email address |
| password_hash | VARCHAR(255) | Hashed password |
| enabled | BOOLEAN | Account status |
| created_at | TIMESTAMPTZ | Creation timestamp |
| updated_at | TIMESTAMPTZ | Last update timestamp |

Email must be unique and lowercase.

4.3 roles

| Column | Data Type | Description |
|---|---|---|
| id | BIGINT IDENTITY | Primary key |
| name | VARCHAR(50) | Unique role name |
| description | VARCHAR(255) | Role description |

Default roles:
ADMIN, MANAGER, STAFF, VIEWER.

4.4 user_roles

| Column | Data Type | Description |
|---|---|---|
| user_id | UUID | Foreign key to users |
| role_id | BIGINT | Foreign key to roles |
| assigned_at | TIMESTAMPTZ | Role assignment timestamp |

The combination of user_id and role_id forms the composite primary key.

4.5 refresh_tokens

| Column | Data Type | Description |
|---|---|---|
| id | UUID | Primary key |
| user_id | UUID | Foreign key to users |
| token_hash | VARCHAR(255) | Unique hashed token |
| expires_at | TIMESTAMPTZ | Token expiration |
| revoked_at | TIMESTAMPTZ | Revocation timestamp |
| created_at | TIMESTAMPTZ | Creation timestamp |

Refresh tokens are stored as hashes rather than plaintext tokens.

4.6 warehouses

| Column | Data Type | Description |
|---|---|---|
| id | UUID | Primary key |
| name | VARCHAR(150) | Warehouse name |
| code | VARCHAR(50) | Unique warehouse code |
| address | TEXT | Warehouse address |
| active | BOOLEAN | Warehouse status |
| created_at | TIMESTAMPTZ | Creation timestamp |
| updated_at | TIMESTAMPTZ | Last update timestamp |

4.7 categories

| Column | Data Type | Description |
|---|---|---|
| id | UUID | Primary key |
| name | VARCHAR(100) | Unique category name |
| description | TEXT | Category description |
| created_at | TIMESTAMPTZ | Creation timestamp |

4.8 products

| Column | Data Type | Description |
|---|---|---|
| id | UUID | Primary key |
| sku | VARCHAR(100) | Unique product SKU |
| name | VARCHAR(200) | Product name |
| description | TEXT | Product description |
| category_id | UUID | Foreign key to categories |
| unit_price | NUMERIC(12,2) | Product price |
| reorder_level | INTEGER | Minimum stock threshold |
| active | BOOLEAN | Product status |
| created_at | TIMESTAMPTZ | Creation timestamp |
| updated_at | TIMESTAMPTZ | Last update timestamp |

Constraints:
- SKU must be unique.
- Unit price cannot be negative.
- Reorder level cannot be negative.
- Deleting a category sets the associated product category_id to NULL.

4.9 inventory

| Column | Data Type | Description |
|---|---|---|
| id | UUID | Primary key |
| product_id | UUID | Foreign key to products |
| warehouse_id | UUID | Foreign key to warehouses |
| quantity | INTEGER | Available stock quantity |
| updated_at | TIMESTAMPTZ | Last update timestamp |

Constraints:
- Quantity cannot be negative.
- A product and warehouse combination must be unique.
- Product and warehouse references cannot be deleted while referenced by inventory.

4.10 orders

| Column | Data Type | Description |
|---|---|---|
| id | UUID | Primary key |
| order_number | VARCHAR(50) | Unique order number |
| customer_name | VARCHAR(150) | Customer name |
| customer_email | VARCHAR(255) | Customer email |
| warehouse_id | UUID | Foreign key to warehouses |
| created_by | UUID | Foreign key to users |
| status | VARCHAR(30) | Order status |
| total_amount | NUMERIC(14,2) | Total order amount |
| notes | TEXT | Additional notes |
| created_at | TIMESTAMPTZ | Creation timestamp |
| updated_at | TIMESTAMPTZ | Last update timestamp |

Allowed order statuses:
PENDING, CONFIRMED, PROCESSING, SHIPPED, DELIVERED, CANCELLED.

The total amount cannot be negative.

4.11 order_items

| Column | Data Type | Description |
|---|---|---|
| id | UUID | Primary key |
| order_id | UUID | Foreign key to orders |
| product_id | UUID | Foreign key to products |
| quantity | INTEGER | Ordered quantity |
| unit_price | NUMERIC(12,2) | Unit price |
| line_total | NUMERIC(14,2) | Total line amount |

Constraints:
- Quantity must be greater than zero.
- Unit price cannot be negative.
- Line total cannot be negative.
- Deleting an order cascades to its order items.
- Products referenced by order items cannot be deleted.

4.12 inventory_movements

| Column | Data Type | Description |
|---|---|---|
| id | UUID | Primary key |
| product_id | UUID | Foreign key to products |
| warehouse_id | UUID | Foreign key to warehouses |
| movement_type | VARCHAR(40) | Type of stock movement |
| quantity_before | INTEGER | Previous quantity |
| quantity_after | INTEGER | Updated quantity |
| quantity_delta | INTEGER | Quantity difference |
| reason | VARCHAR(500) | Reason for movement |
| performed_by | VARCHAR(255) | User who performed the operation |
| reference_type | VARCHAR(50) | Reference category |
| reference_id | UUID | Related record identifier |
| created_at | TIMESTAMPTZ | Movement timestamp |

Constraints:
- Previous and updated quantities cannot be negative.
- Quantity delta must equal quantity_after minus quantity_before.
- Product and warehouse must reference existing records.

5. Database Indexes

| Index | Table | Indexed Columns |
|---|---|---|
| idx_user_roles_role_id | user_roles | role_id |
| idx_refresh_tokens_user_id | refresh_tokens | user_id |
| idx_refresh_tokens_expires_at | refresh_tokens | expires_at |
| idx_products_category_id | products | category_id |
| idx_inventory_warehouse_id | inventory | warehouse_id |
| idx_inventory_product_id | inventory | product_id |
| idx_orders_warehouse_id | orders | warehouse_id |
| idx_orders_created_by | orders | created_by |
| idx_orders_status | orders | status |
| idx_order_items_order_id | order_items | order_id |
| idx_order_items_product_id | order_items | product_id |
| idx_inventory_movements_product | inventory_movements | product_id, created_at DESC |
| idx_inventory_movements_warehouse | inventory_movements | warehouse_id, created_at DESC |
| idx_inventory_movements_created | inventory_movements | created_at DESC |

6. Flyway Database Migrations

| Version | Migration File | Description |
|---|---|---|
| V1 | V1__initialize_database.sql | Initializes system metadata |
| V2 | V2__create_authentication_schema.sql | Creates users, roles, user_roles and refresh_tokens |
| V3 | V3__create_inventory_schema.sql | Creates warehouses, categories, products and inventory |
| V4 | V4__create_orders_schema.sql | Creates orders and order_items |
| V5 | V5__create_inventory_movement_audit.sql | Creates inventory movement audit history |

7. Data Integrity and Security

- Primary keys uniquely identify records.
- Foreign keys maintain referential integrity.
- Unique constraints prevent duplicate values.
- Check constraints enforce valid quantities and amounts.
- Indexes improve query performance.
- Passwords are stored as hashes.
- Refresh tokens are stored as hashes.
- Flyway manages database schema changes.

8. Conclusion

The StockFlow database supports inventory management, multi-warehouse stock tracking, order processing, user authentication and inventory auditability.

The relational structure maintains data consistency through constraints, relationships and indexes.

Project: StockFlow — Intelligent Inventory & Order Management System
Database: PostgreSQL
Migration Tool: Flyway
Author: Preethi J
