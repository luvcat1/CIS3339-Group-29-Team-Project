# Deploying the Data Platform

The application consists of a Node.js/Express API, a Vue/Vite frontend, and a
MongoDB database. Install a supported Node.js LTS release and make a MongoDB
database available before starting either application.

## Configure MongoDB

Create a MongoDB database, locally or in Atlas. Set `MONGO_URL` to its
connection string and set `ORG_ID` to a 24-character ObjectId in the
`CIS-3339-Project/backend/.env` file. The database initializer creates the
organization using that ID if it does not exist. Keep database credentials
private and do not commit a populated `.env` file.

## Run locally

Open a terminal in `CIS-3339-Project/backend`:

1. Copy `.env.example` to `.env` and set `MONGO_URL`, `ORG_ID`, and a unique,
   long random `JWT_SECRET`. `PORT` defaults to `3000`.
2. Install dependencies and initialize the database:

   ```sh
   npm install
   npm run db:init
   ```

   This creates the configured organization if needed, demo accounts, and
   representative client, service, and event records. One sample event has an
   attendee. Re-running the initializer does not delete data or duplicate the
   seeded records. The demo credentials are for the course only.
3. Start the API:

   ```sh
   npm start
   ```

In another terminal, open `CIS-3339-Project/frontend`, copy `.env.example` to
`.env`, and set `VITE_ROOT_API` to the API's base URL (locally,
`http://localhost:3000`). Then run:

```sh
npm install
npm run dev
```

Open the local URL printed by Vite and sign in with either demo account.

## Deploy to hosting

1. Deploy the backend as a Node.js service with `CIS-3339-Project/backend` as
   its root directory. Set `MONGO_URL`, `ORG_ID`, `JWT_SECRET`, and (if required
   by the host) `PORT` in the service's private environment settings.
2. Run `npm install` and `npm run db:init` in the backend deployment
   environment once the database is reachable.
3. Deploy the frontend as a static site with `CIS-3339-Project/frontend` as
   its root directory. Set `VITE_ROOT_API` to the public backend URL before
   building. Use `npm install` and `npm run build`; publish the generated
   `dist` directory and configure the host to serve the SPA's `index.html` for
   client-side routes.
4. Visit the frontend's public URL and test both demo logins. Ensure the API
   host permits requests from the deployed frontend origin.

For component-specific notes, see [backend/README.md](./backend/README.md) and
[frontend/README.md](./frontend/README.md).


