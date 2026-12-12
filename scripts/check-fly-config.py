"""Validate the versioned Fly.io config and print its app name."""

import sys
import tomllib
from pathlib import Path


def require(condition, message):
    if not condition:
        raise ValueError(message)


def main():
    root = Path(__file__).resolve().parents[1]
    with (root / "fly.toml").open("rb") as file:
        config = tomllib.load(file)

    app = config["app"]
    require(app == "wayoflight", "Expected app wayoflight")
    require(config["primary_region"] == "iad", "Expected primary region iad")
    dockerfile = config["build"]["dockerfile"]
    require(
        dockerfile == "Dockerfile" and (root / dockerfile).is_file(),
        "Expected the Dockerfile at the repository root",
    )

    service = config["http_service"]
    require(
        service["internal_port"] == 3000 and config["env"]["PORT"] == "3000",
        "Expected PORT and internal_port to match on port 3000",
    )
    require(service["force_https"] is True, "Expected HTTPS enforcement")
    require(service["processes"] == ["app"], "Expected the app process group")
    require(
        any(
            check["path"] == "/api/health/ready" and check["method"] == "GET"
            for check in service["checks"]
        ),
        "Expected a GET /api/health/ready check",
    )
    machines = config["vm"]
    require(
        len(machines) == 1
        and machines[0]["size"] == "shared-cpu-1x"
        and machines[0]["memory"] == "256mb",
        "Expected shared-cpu-1x with 256 MB",
    )
    print(app)


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, TypeError) as error:
        sys.exit(f"Invalid Fly.io configuration: {error}")
