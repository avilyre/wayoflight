# ADR 004 — Portable Docker deployment on Render

Use one Docker Web Service on Render for the compiled React frontend and Fastify API. Keep the existing Supabase PostgreSQL database and its `wayoflight` schema. The owner deploys an approved development commit from the Render dashboard. GitHub Actions validates the code and the production image using disposable PostgreSQL.

Like Onmaway, the container runs migrations before it starts the API. The migrator keeps a transaction, migration history, and an advisory lock. The development service uses one database credential, so the API has the privileges the migrator requires. Review separate migration and runtime privileges before production.

The provider supplies network and resource settings. The image defines the application entry point, accepts explicit runtime configuration, and serves a single HTTPS origin. See the [deployment guide](../deployment.md).
