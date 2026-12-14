# folio storefront (CodeShelf)

React + Vite + TypeScript shop UI. The brand in the interface is **folio**. The repository name stays CodeShelf.

The dev server proxies `/api` and `/pictures` to the API, so the app uses relative URLs. CORS on the API also allows `http://localhost:5173` and `http://127.0.0.1:5173`.

## Run both

Terminal 1, from `backend/`:

```bash
npm install
cp .env.example .env
npm run dev
npm run create-admin -- --email admin@codeshelf.local --password 'admin-password'
```

Terminal 2, from `frontend/`:

```bash
npm install
npm run dev
```

Open http://localhost:5173. The API listens on http://localhost:3000/api.

`npm run build` typechecks and writes `dist/`.
