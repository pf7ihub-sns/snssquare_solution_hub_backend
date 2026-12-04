# Client Demo Backend

Express API for the SNS Square client demo. The React app lives in a separate repository.

## Setup

```bash
npm install
```

Copy `.env.example` to `.env` and set `MONGODB_URI`, `FRONTEND_URL`, `JWT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`.

The configured admin email must exist in MongoDB. For a new database, run `npm run seed:admin` once. Existing registered users become members when the server starts. Existing member passwords remain valid and are rehashed on their next login if they were stored in plaintext.

## Run

```bash
npm run dev
```

The API listens on port 5001. Login and session routes are under `/api/auth`. Only the configured admin can access `/api/users` to create members, change passwords, and grant solution permissions. Public registration is disabled. New members see all solutions by default but have no workflow, website, demo, deck, or resource actions until granted.

## Docker

```bash
docker build -t client-demo-backend .
docker run -p 5001:5001 --env-file .env client-demo-backend
```

The image does not include `.env`. Pass `MONGODB_URI`, `FRONTEND_URL`, `JWT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` at runtime.

## Jenkins

`Jenkinsfile` installs dependencies, builds `client-demo-backend` tagged with the Jenkins build number and `latest`, then checks that the image exists. It does not push the image or start a container. Supply the runtime environment wherever the container is deployed.
