# ADR 003 — Unified Docker deployment on Fly.io

Superseded by [ADR 004](004-render-deployment.md).

Bundle the built web assets with the Fastify API to deploy one image per environment. This creates one origin and a shared rollback. Static delivery and the API scale and fail together. Separate them later if measured demand warrants independent operation.
