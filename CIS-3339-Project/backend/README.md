# Backend

This implementation is for NodeJS based on [Express](https://expressjs.com/) and [MongoDB](https://www.mongodb.com/) and uses [mongoose](https://mongoosejs.com/) as the ODM.

For end-to-end local and hosted deployment instructions, see
[../README.md](../README.md).

## Project setup

Install all dependencies.

    npm install

### Before startup
You need to setup a MongoDB database (can be local or remote).

Make sure you have a collection named 'org' in your database that contains at least one organization with the orgid listed in your environment variable (see below).

An example document inside the org collection in the DB could look like:
```
{
    "_id" : ObjectId("64e0380b3cc28d087655693b"),
    "name" : "Community Center"
}
```

The database must have an organization matching `ORG_ID`. To create the required
course demo accounts for that organization, configure `.env` and run:

    npm run seed:demo-users

This creates or resets `admin` / `admin` with the editor role and `user` / `user`
with the viewer role. These credentials are for demonstration only. Never use
them for real users or production systems.

An example document inside the 'users' collection in the DB could look like:
```
{
    "_id" : ObjectId("64e03e5e3cc28d0886756963"),
    "username" : "marry",
    "role" : "editor",
    "password" : "$2b$10$Vt4jS2ORVImiuyhvAbS1DO8tnEUB0buUUadpFVoho6TfJXzKbRi8a",
    "org" : ObjectId("64e0380b3cc28d087655693b")
}
```

Copy `.env.example` to `.env` and set the following variables:

    MONGO_URL=your private MongoDB connection string
    PORT=3000
    ORG_ID=the organization ObjectId in the database
    JWT_SECRET=a long, randomly generated secret used to sign JWTs

Do not commit `.env` or share a live MongoDB connection string in Canvas or
other public submissions. Use a private secrets manager or deployment-host
environment settings.

### Start the backend

To start the backend for development, run:

    npm start

## Postman Documentation

More details about the API endpoints can be be found at <https://documenter.getpostman.com/view/25012176/2s9Y5Zv1xz>
