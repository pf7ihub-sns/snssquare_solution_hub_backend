# Client Demo Backend

Express API for the SNS Square client demo. The React app lives in a separate repository.

## Setup

```bash
npm install
```

Copy `.env.example` to `.env` and set `MONGODB_URI`, `FRONTEND_URL`, and `JWT_SECRET` for the API. Admin credentials are stored in MongoDB, not required by the running API.

Before the first admin login, run `npm run seed:admin` once from a trusted terminal with database access. It prompts for the admin email and password without displaying the password. For a non-interactive one-time job, provide `ADMIN_EMAIL` and `ADMIN_PASSWORD` as seed-only secrets. The command creates the admin with a bcrypt password hash, or updates that same admin's password if it already exists. It refuses to create a second admin with a different email. Do not put seed-only credentials in the running API's environment or run the seed command on every startup. Existing registered member passwords remain valid and are rehashed on their next login if they were stored in plaintext.

## Run

```bash
npm run dev
```

The API listens on port 5001. Login and session routes are under `/api/auth`. Only the database account with `role: admin` can access `/api/users` to create members, change member passwords, and grant solution permissions. Public registration is disabled. New members see all solutions by default but have no workflow, website, demo, deck, or resource actions until granted.

## Docker

```bash
docker build -t client-demo-backend .
docker run -p 5001:5001 --env-file .env client-demo-backend
```

The image does not include `.env`. Pass `MONGODB_URI`, `FRONTEND_URL`, and `JWT_SECRET` at runtime. In ECS, use Secrets Manager for `MONGODB_URI` and `JWT_SECRET`. Run `npm run seed:admin` as a one-time task with database access before switching the service to this version.

## Jenkins

`Jenkinsfile` installs dependencies, builds `client-demo-backend` tagged with the Jenkins build number and `latest`, then checks that the image exists. It does not push the image or start a container. Supply the runtime environment wherever the container is deployed.
