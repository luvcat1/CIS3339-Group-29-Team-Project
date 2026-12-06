# Deploying the Data Platform

The application consists of a Node.js/Express API, a Vue/Vite frontend, and a
MongoDB database. Install a supported Node.js LTS release and make a MongoDB
database available before starting either application.

## Configure MongoDB

Create a database and an organization document in its `org` collection. For
example, in `mongosh`:

```javascript
db.org.insertOne({ name: 'Community Center' })
```

Copy the returned `insertedId` for `ORG_ID`. Keep the database connection URI
and database credentials private. Do not commit a populated `.env` file or
submit a live connection URI to Canvas; configure it through your host's
private environment-variable or secrets settings.

## Run locally

Open a terminal in `CIS-3339-Project/backend`:

1. Copy `.env.example` to `.env` and set `MONGO_URL`, `ORG_ID`, and a unique,
   long random `JWT_SECRET`. `PORT` defaults to `3000`.
2. Install dependencies and provision the required demo accounts:

   ```sh
   npm install
   npm run seed:demo-users
   ```

   This creates or resets `admin` / `admin` as an editor and `user` / `user` as
   a viewer for the configured organization. These deliberately simple
   credentials are for the course demo only; do not reuse them for real users
   or production systems.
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
2. Run `npm install` and `npm run seed:demo-users` in the backend deployment
   environment once the database and organization are available. Run the
   seeder again only when you intend to reset those demo passwords and roles.
3. Deploy the frontend as a static site with `CIS-3339-Project/frontend` as
   its root directory. Set `VITE_ROOT_API` to the public backend URL before
   building. Use `npm install` and `npm run build`; publish the generated
   `dist` directory and configure the host to serve the SPA's `index.html` for
   client-side routes.
4. Visit the frontend's public URL and test both demo logins. Ensure the API
   host permits requests from the deployed frontend origin.

For component-specific notes, see [backend/README.md](./backend/README.md) and
[frontend/README.md](./frontend/README.md).


