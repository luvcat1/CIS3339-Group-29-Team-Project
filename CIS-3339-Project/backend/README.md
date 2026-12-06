# Backend

This implementation is for NodeJS based on [Express](https://expressjs.com/) and [MongoDB](https://www.mongodb.com/) and uses [mongoose](https://mongoosejs.com/) as the ODM.

For end-to-end local and hosted deployment instructions, see
[../README.md](../README.md).

## Project setup

Install all dependencies.

    npm install

### Initialize the database

Copy `.env.example` to `.env` and set `MONGO_URL`, `ORG_ID`, and `JWT_SECRET`.
`ORG_ID` must be a 24-character MongoDB ObjectId. Then run:

    npm run db:init

The initializer creates the organization if it is missing, upserts the
`admin` / `admin` editor and `user` / `user` viewer accounts with bcrypt-hashed
passwords, and inserts stable sample clients, services, and events. One sample
event includes an attendee. Re-running the command does not delete data or add
duplicate sample records. Optional `SEED_VIEWER_*` and `SEED_EDITOR_*`
environment variables can override the demo credentials.

The default accounts are for the course demonstration only. Do not reuse them
for real users or production systems.

For the full set of environment variables and deployment steps, see
[../README.md](../README.md).

### Start the backend

To start the backend for development, run:

    npm start

### Authentication, roles, and organization isolation

After a successful login, the JWT contains the user's role and `orgId`.
`requireAuth` verifies the token and attaches its claims to `req.user`.
`requireRole('editor')` blocks viewers from data-changing routes with `403`.
The shared `withOrg(filter, req)` helper adds the organization from
`req.user.orgId` to database filters; client queries apply it to the clients'
`orgs` membership array. Routes do not trust an organization supplied by a
request body or URL. Records outside the token's organization return `404`.
Registering an already registered client returns `200` with
`{ "message": "Already registered" }`; deregistering a missing registration
returns `200` with `{ "message": "Not registered" }`. A client or event from
another organization returns `404`.

Run the API integration test from this directory after configuring `MONGO_URL`
and `JWT_SECRET` in `.env`:

    npm run check:api

On Windows PowerShell, use `npm.cmd run check:api` if the `npm` script is
blocked by the execution policy. The same test also runs as part of `npm test`.

The test creates uniquely identified temporary records in two organizations,
checks cross-organization reads and updates, role enforcement, and event
registration behavior, then removes its test records.

## Postman Documentation

More details about the API endpoints can be be found at <https://documenter.getpostman.com/view/25012176/2s9Y5Zv1xz>
