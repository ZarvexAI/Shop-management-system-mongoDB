# ShopKeeper: Shop Management System

A full-stack shop management system for a small shop owner. The **FastAPI + MongoDB** backend manages products, categories, inventory, sales and billing. The frontend provides an interface for account signup/login and day-to-day shop management, including a dashboard with key business statistics and charts.

## Features

### Authentication
- **Owner signup:** create an owner account using a name, email and password.
- **Owner login:** sign in using the registered email and password.
- **Password hashing:** passwords are hashed with `pwdlib` (Argon2id) before being stored in MongoDB. Plain-text passwords are not saved.
- **Duplicate email prevention:** signup checks whether the email is already registered and rejects duplicate accounts.
- **No JWT or session authentication yet:** login verifies the credentials, but does not issue a token or create a persistent session. The existing shop-management API routes are not protected by authentication at this stage.

### Shop management
- **Categories:** add, view, update and delete. Names are unique (case-insensitive). Renaming a category also renames it in all its products, and a category that still has products cannot be deleted.
- **Products:** add, view, filter by category, search by name, view low-stock products, update, restock and delete. Names are unique, the category must exist, price must be greater than 0 and stock cannot be negative.
- **Sales / billing:** create a bill with several products. Every item is checked first (product exists and enough stock is available), prices are read from the database rather than trusted from the client, and stock is reduced only after the whole bill is valid.
- **Cancel a sale:** restore the sold quantities to product stock and remove the bill.
- **Sales history:** view sales from newest to oldest and search by customer name.
- **Dashboard:** view key shop statistics, including total products, stock value, low-stock count, today's sales count and today's revenue, with visual charts.
- Each bill saves the product name and price at the time of sale, so old bills do not change when product prices are updated.

## Tech Stack

| Tool | Purpose |
|---|---|
| FastAPI + Uvicorn | Backend framework and server |
| MongoDB (Atlas or local) | Database |
| PyMongo | MongoDB driver |
| Pydantic | Request validation |
| `pwdlib` (Argon2id) | Password hashing and verification |
| `python-dotenv` | Loads the database URI from `.env` |
| Poetry | Dependency management |
| HTML, CSS, JavaScript | Frontend interface |

## Screenshots

Add or update screenshots here to show the current frontend, including the login/signup screens and dashboard.

<!-- Example:
| Login / Signup | Dashboard |
|---|---|
| ![Login](screenshots/login.png) | ![Dashboard](screenshots/dashboard.png) |
-->

## Project Structure

```text
Shop-management-system-mongoDB/
├── main.py                 # FastAPI app, CORS and router registration
├── config/
│   └── db_connection.py    # MongoDB connection
├── validations/            # Pydantic request models
├── routes/                 # Authentication, categories, products, sales and dashboard
├── frontend/
│   └── index.html          # Frontend entry point (adjust if your frontend uses a different filename)
├── pyproject.toml          # Dependencies (Poetry)
├── poetry.lock
└── .env                    # Not uploaded; contains your DB_URI
```

## Getting Started

Requirements: Python 3 and [Poetry](https://python-poetry.org/docs/#installation).

### 1. Clone the repository

```bash
git clone https://github.com/ZarvexAI/Shop-management-system-mongoDB.git
cd Shop-management-system-mongoDB
```

### 2. Install dependencies

Poetry creates the virtual environment and installs the dependencies from `poetry.lock`.

```bash
poetry install --no-root
```

### 3. Set up the database

Create a `.env` file in the project root:

```env
DB_URI=your_mongodb_connection_string
```

The application uses the `Shop_Management` database. Its collections include:

- `Owners` — owner account details and password hashes
- `Categories` — shop categories
- `Products` — product and inventory records
- `Sales` — sales and billing records

Use a free MongoDB Atlas cluster or a local MongoDB instance (for example, `mongodb://localhost:27017`). Collections are created automatically when first used.

### 4. Start the backend

```bash
poetry run uvicorn main:app --reload
```

The API runs at `http://127.0.0.1:8000`. Interactive API documentation is available at `http://127.0.0.1:8000/docs`.

### 5. Open the frontend

Open the frontend's entry HTML file in your browser. If it is `frontend/index.html`, you can double-click that file. Keep the backend running while using the frontend, and make sure the API base URL configured in the frontend points to the backend address (by default, `http://127.0.0.1:8000`).

> Create at least one category before adding products, because every product needs an existing category.

## API Endpoints

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/Auth/signup` | Register an owner account |
| POST | `/Auth/login` | Verify owner login credentials |

Signup accepts the owner's name, email and password. Login accepts the email and password. Passwords are hashed before storage and verified during login.

**Authentication limitation:** JWT is not implemented yet. The login endpoint does not return an access token, and the existing category, product, sales and dashboard endpoints are not protected routes. The signup/login feature currently verifies credentials but does not establish an authenticated session for subsequent API requests.

### Categories

| Method | Endpoint | Description |
|---|---|---|
| POST | `/Categories/create` | Add a category |
| GET | `/Categories/getall` | List all categories |
| GET | `/Categories/search/{id}` | Get one category by id |
| PUT | `/Categories/update/{id}` | Update a category (also renames it in its products) |
| DELETE | `/Categories/delete/{id}` | Delete a category (blocked if products use it) |

### Products

| Method | Endpoint | Description |
|---|---|---|
| POST | `/Products/create` | Add a product |
| GET | `/Products/getall` | List all products |
| GET | `/Products/getby/{category}` | Filter by category |
| GET | `/Products/getbyname/{name}` | Search by name (partial, case-insensitive) |
| GET | `/Products/low-stock` | Products at or below their low-stock limit |
| GET | `/Products/getbyid/{id}` | Get one product by id |
| PUT | `/Products/update/{id}` | Update a product |
| PATCH | `/Products/restock/{id}` | Add stock to a product |
| DELETE | `/Products/delete/{id}` | Delete a product |

### Sales

| Method | Endpoint | Description |
|---|---|---|
| POST | `/Sales/create` | Create a bill and reduce stock |
| GET | `/Sales/getall` | List all sales, newest first |
| GET | `/Sales/getbyid/{id}` | Get one sale |
| GET | `/Sales/getbyname/{name}` | Search sales by customer name |
| DELETE | `/Sales/delete/{id}` | Cancel a sale and restore stock |

### Dashboard

| Method | Endpoint | Description |
|---|---|---|
| GET | `/Dashboard/summary` | Retrieve shop summary statistics |

## Request Examples

**Owner signup** (`POST /Auth/signup`)

```json
{
  "admin_name": "Shop Owner",
  "admin_email": "owner@example.com",
  "admin_password": "your_password"
}
```

The password must contain at least 8 characters. It is hashed before being saved.

**Owner login** (`POST /Auth/login`)

```json
{
  "admin_email": "owner@example.com",
  "admin_password": "your_password"
}
```

**Create a category** (`POST /Categories/create`)

```json
{
  "category_name": "Dairy",
  "category_description": "Milk and cheese"
}
```

**Create a product** (`POST /Products/create`)

```json
{
  "product_name": "Milk Pack 1L",
  "product_category": "Dairy",
  "product_price": 280,
  "product_stock": 50,
  "product_low_stock_limit": 10,
  "product_description": "Fresh milk"
}
```

**Restock** (`PATCH /Products/restock/{id}`)

```json
{
  "restock_quantity": 20
}
```

**Create a sale** (`POST /Sales/create`). Only product IDs and quantities are sent; the server reads product names and prices from the database.

```json
{
  "customer_name": "Ali",
  "items": [
    {
      "product_id": "665f1c2e9b1e8a3d4c5b6a7f",
      "quantity": 2
    }
  ]
}
```

## Response Format

A successful response follows this general format:

```json
{
  "status": "success",
  "data": {},
  "message": "..."
}
```

An error response follows this general format:

```json
{
  "status": "error",
  "data": [],
  "message": "..."
}
```

Invalid request bodies (for example, a negative price or a password shorter than the required minimum) are rejected by Pydantic with a `422` response.

## Business Rules

- Product and category names are unique, ignoring upper/lower case and extra spaces.
- Signup rejects an email address that is already registered.
- Owner passwords are stored as hashes, not plain text.
- A sale is validated completely before any stock changes. One invalid item cancels the whole bill, and no stock is reduced.
- Stock is changed with MongoDB's `$inc` operation, not by reading and rewriting the value.
- A product has low stock when `stock <= low_stock_limit` (default 5).
- Today's sales on the dashboard are counted by calendar date.

## Possible Improvements

- Implement JWT-based authentication and protect the shop-management endpoints.
- Add password reset functionality.
- Return appropriate HTTP status codes with `HTTPException` (for example, 201, 400 and 404) instead of returning an error dictionary with status 200.
- Add pagination to the product list.
- Add profit reporting using a `cost_price` field.
- Deploy the API (Render or Railway) and point the frontend to the deployed backend.

## Credits

Project brief by Scorvix Solutions. The frontend was created with AI assistance and connected to the FastAPI backend.
