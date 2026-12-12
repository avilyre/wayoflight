# Deployment

Build and verify the portable image from the repository root.

```sh
docker build -t wayoflight:local .
docker run --rm -p 127.0.0.1:3000:3000 wayoflight:local
```

In a second terminal run `node scripts/smoke.mjs http://127.0.0.1:3000`. The image runs unprivileged. Configure the listen port with `PORT`. The bundled HTML is revalidated and hashed assets use immutable caching. Store operational settings in environment variables.

## Fly.io development

Confirm costs, app name availability, and São Paulo region availability in the intended Fly organization. Create `wayoflight-dev` with `fly apps create wayoflight-dev --org <org>`. If the name is taken, create another name and set the `FLY_APP_NAME` variable in the GitHub Environment named `development`. Store an app-scoped deploy token as the environment secret `FLY_API_TOKEN`. Restrict deployments from that environment to the `development` branch.

After a successful CI run on a push to `development`, GitHub Actions deploys the unified image and checks the public site, assets, and API. The configuration starts with a shared CPU, 256 MB, HTTPS, and automatic start and stop. An idle instance may take longer to respond. The scaffold PR itself triggers validation. Its owner merge triggers deployment once the app and token are configured. Provision production separately in a future release.

## Rollback

Identify the last healthy image with `fly releases --app <app> --image`. Redeploy its image reference using `fly deploy --app <app> --config infrastructure/fly/development.toml --image <image>` and run the smoke script against the Fly URL. If configuration also changed, use the configuration from the matching revision. This restores both the API and web assets together.
