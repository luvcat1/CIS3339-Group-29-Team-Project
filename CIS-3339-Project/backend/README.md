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

## Postman Documentation

More details about the API endpoints can be be found at <https://documenter.getpostman.com/view/25012176/2s9Y5Zv1xz>
