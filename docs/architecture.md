# Architecture

The monorepo has two private pnpm workspaces. The web workspace owns browser UI and the design system. The API workspace owns HTTP behavior and will own official gameplay outcomes and persistent state.

The web app composes features from reusable primitives. Shared primitives have no feature dependencies and features use shared components without importing each other's internals. The API separates application construction, server startup, and domain routes. The root lint command checks import boundaries and cycles.

Both apps build and develop independently. The production image bundles the Vite build as files and lets Fastify serve them on the same origin. The scaffold menu uses zero API requests. The sole API route is `GET /api/health/live` and returns HTTP 200 with `{"status":"ok"}`. Other API paths return JSON 404 responses.
