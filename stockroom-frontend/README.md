# Stockroom — ShopKeeper Frontend

A responsive HTML/CSS/JavaScript frontend for the ShopKeeper FastAPI backend.

## Run it

1. Start your FastAPI server.
2. Serve this folder with a local static server (recommended), for example VS Code Live Server.
3. Open the local frontend URL in your browser.
4. The API base is configured at the top of `app.js`:

   `const API_BASE = "http://127.0.0.1:8000";`

## Backend connection

This frontend uses the routes from the supplied OpenAPI document:

- `POST /Admin/Signup`
- `POST /Admin/Login`
- `GET /Dashboard/summary`
- Categories: `/Categories/create`, `/getall`, `/search/{id}`, `/update/{id}`, `/delete/{id}`
- Products: `/Products/create`, `/getall`, `/getby/{category}`, `/getbyname/{name}`, `/low-stock`, `/getbyid/{id}`, `/update/{id}`, `/restock/{id}`, `/delete/{id}`
- Sales: `/Sales/create`, `/getall`, `/getbyid/{id}`, `/getbyname/{name}`, `/delete/{id}`

Request bodies are based on the OpenAPI schemas:
- Signup: `admin_name`, `admin_email`, `admin_password`
- Login: `admin_email`, `admin_password`
- Product: `product_name`, `product_category`, `product_price`, `product_stock`, optional `product_low_stock_limit`, optional `product_description`
- Category: `category_name`, optional `category_description`
- Sale: `customer_name`, `items: [{ product_id, quantity }]`
- Restock: `{ restock_quantity }`

## Important notes

- The OpenAPI document does not define response schemas for your endpoints. The UI therefore handles common response wrappers and field names, but you may need small adjustments in `app.js` to match the exact JSON your routes return.
- Enable CORS in FastAPI for the frontend's local origin if the browser blocks API requests.
- Your current login endpoint only verifies credentials and returns a response; it does not issue a JWT or create a server-side session. This frontend's admin label is only a client-side UI state, **not real access control**. Protect backend routes separately when you add authentication/session handling.
- For a production deployment, serve over HTTPS and implement backend authorization before treating the admin area as private.
