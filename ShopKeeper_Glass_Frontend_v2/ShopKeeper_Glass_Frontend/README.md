# ShopKeeper — A Glass Spine Frontend

A responsive HTML/CSS/JavaScript frontend for the existing ShopKeeper FastAPI backend.

## Run it

1. Start your FastAPI backend:
   ```bash
   poetry run uvicorn main:app --reload
   ```
2. Open `index.html` in a browser, or use VS Code Live Server.
3. Make sure the backend is available at `http://127.0.0.1:8000`.

If your backend uses a different address, change `API_BASE` at the top of `app.js`.

## Included screens

- Owner login and signup
- Dashboard overview
- Product inventory (create, update, restock, delete, search and filters)
- Categories (create, update, delete)
- Sales history and cancellation
- New bill / checkout

## API routes used

- `POST /Admin/Signup`
- `POST /Admin/Login`
- `GET /Dashboard/summary`
- `GET /Products/getall`
- `POST /Products/create`
- `PUT /Products/update/{id}`
- `PATCH /Products/restock/{id}`
- `DELETE /Products/delete/{id}`
- `GET /Categories/getall`
- `POST /Categories/create`
- `PUT /Categories/update/{id}`
- `DELETE /Categories/delete/{id}`
- `GET /Sales/getall`
- `POST /Sales/create`
- `DELETE /Sales/delete/{id}`

## Important integration notes

- The frontend uses the request fields from the supplied OpenAPI specification.
- The OpenAPI document did not describe successful response schemas. The UI therefore supports common response wrappers such as a raw array, `{ "data": [...] }`, or module-named arrays. If your backend uses a different response shape, adjust the normalizers in `app.js`.
- Dashboard statistic keys are read from several common names; if your `/Dashboard/summary` response uses other keys, update `renderDashboard()` in `app.js`.
- The login/signup screens call your existing `/Admin` routes. The current backend specification does not expose JWT token endpoints or protected-route dependencies. The frontend's sessionStorage owner marker is only a client-side UI gate, **not secure authentication**. Do not deploy this as a production authentication boundary until JWT/session verification and backend route protection are implemented.
- If your API uses CORS restrictions, allow the frontend's development origin in FastAPI. Opening the file directly may use the browser's `file://` origin; using VS Code Live Server is recommended.

## Design

Glass Spine v2: layered translucent surfaces with real backdrop blur and edge highlights, animated ambient light orbs, subtle grain/grid texture, cursor-follow glow on desktop, floating auth artwork, hover lift, animated page entrances, count-up dashboard metrics, animated chart bars, shimmer buttons, and responsive layouts. The glass effect is kept behind readable tables and forms so the interface remains practical for daily shop operations.
