# Test workspace

Track test plans, IT and QA checks, fix versions and to-dos across projects. This standalone edition includes the animated interface, drag ordering, and keyboard move controls from the hosted app. It starts with an empty default project. Hosted records and sign-in are separate.

## Run with Docker

Extract the entire ZIP. From the directory containing compose.yaml, run:

    docker compose up --build -d

Open http://localhost:3000. Add a fix version before adding its first plan. Stop with:

    docker compose down

SQLite stores records in /data/workspace.sqlite on the named workspace-data volume. Normal stops, rebuilds and restarts keep that volume. The option down -v deletes it. Compose binds the port to your own machine. Anyone with access to the standalone web server can read and modify the workspace.

## Run without Compose

    docker build -t test-workspace .
    docker volume create test-workspace-data
    docker run -d --name test-workspace -p 127.0.0.1:3000:3000 -v test-workspace-data:/data test-workspace

## Source and local development

The compiled client and server are included, so the Docker build only needs the Node base image. To run directly with Node 24, use node server/main.mjs. The default database directory is ./data. To rebuild after source edits, run npm ci followed by npm run build, then restart the app (or rebuild the image). The React entry point is app/main.tsx. The API source is server/workspace.ts. SQL migrations run automatically on startup.
