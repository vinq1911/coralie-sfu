# Versioning

**Purpose**: Describes versioning scheme and Docker image naming conventions for the Coralie SFU system.

**Scope**: Covers version format, image tagging, and deployment versioning.

**If you are an AI agent**: When changing versioning scheme or image naming, update this document and all references in Makefiles and deployment configs.

## Version Format

Versions follow [Semantic Versioning](https://semver.org/):

- **MAJOR**: Breaking changes
- **MINOR**: New features (backward compatible)
- **PATCH**: Bug fixes (backward compatible)

Example: `0.1.0`

Current version is stored in `VERSION` file at repository root.

## Docker Image Naming

### Repository Pattern

All images follow this pattern:

```
$(DOCKER_REGISTRY)/coralie-sfu-<service>
```

Where:
- `DOCKER_REGISTRY`: Docker registry (default: `reg.r.lastbot.com`)
- `<service>`: Service name (edgegate, polycore, edgerelay, edgepop, streamcaster, roomdirectory)

Examples:
- `reg.r.lastbot.com/coralie-sfu-edgegate`
- `reg.r.lastbot.com/coralie-sfu-polycore`
- `reg.r.lastbot.com/coralie-sfu-edgerelay`

### Tag Format

Tags use the version from `VERSION` file:

```
$(DOCKER_REGISTRY)/coralie-sfu-<service>:$(DOCKER_TAG)
```

Where `DOCKER_TAG` defaults to `$(VERSION)`.

Examples:
- `reg.r.lastbot.com/coralie-sfu-edgegate:0.1.0`
- `reg.r.lastbot.com/coralie-sfu-polycore:0.1.0`

### Tag Variants

Optional tag variants can include Git SHA:

```
$(DOCKER_REGISTRY)/coralie-sfu-<service>:$(VERSION)-$(GIT_SHA)
```

Example:
- `reg.r.lastbot.com/coralie-sfu-edgegate:0.1.0-a1b2c3d`

### Environment Variables

Set in `.env` or `.env.example`:

```bash
DOCKER_REGISTRY=reg.r.lastbot.com
DOCKER_TAG=0.1.0
# Optional: DOCKER_TAG_VARIANT=$(VERSION)-$(GIT_SHA)
```

## Version Management

### Updating Version

1. Update `VERSION` file:
   ```bash
   echo "0.2.0" > VERSION
   ```

2. Update `.env` or set `DOCKER_TAG`:
   ```bash
   export DOCKER_TAG=0.2.0
   ```

3. Rebuild and push images:
   ```bash
   make docker-build-all
   make docker-push-all
   ```

### Version in Code

Services can read version from:
- Build-time variable (via `-ldflags`)
- Environment variable
- `VERSION` file (if mounted)

Example build:

```bash
go build -ldflags "-X main.version=$(cat VERSION)" ...
```

## Kubernetes Deployment

### Image Tags in Kustomize

Base configuration uses image tags from environment:

```yaml
images:
  - name: reg.r.lastbot.com/coralie-sfu-edgegate
    newTag: "0.1.0"  # From DOCKER_TAG
```

Overlays can override:

```yaml
# overlays/dev/kustomization.yaml
images:
  - name: reg.r.lastbot.com/coralie-sfu-edgegate
    newTag: "dev"
```

### Rolling Updates

To update deployed version:

1. Build and push new images:
   ```bash
   DOCKER_TAG=0.2.0 make docker-build-all docker-push-all
   ```

2. Update Kustomize image tags:
   ```yaml
   images:
     - name: reg.r.lastbot.com/coralie-sfu-edgegate
       newTag: "0.2.0"
   ```

3. Apply:
   ```bash
   kubectl apply -k deploy/k8s/base
   ```

Kubernetes will perform rolling update.

## Version Compatibility

### Service Compatibility

Services should be compatible within the same major version:
- `0.1.x` services can work together
- `0.2.x` may require all services to be `0.2.x` (if protocol changes)

### Protocol Versioning

Protocol versioning is separate from service versioning:
- Proto files may have version suffixes (e.g., `coralie.sfu.v1`)
- Protocol changes may require service version bumps

## Git Tags

Tag releases in Git:

```bash
git tag -a v0.1.0 -m "Release 0.1.0"
git push origin v0.1.0
```

Tags should match `VERSION` file (with `v` prefix).

## Changelog

Maintain a changelog (future):

- `CHANGELOG.md` at repository root
- Document changes per version
- Include breaking changes, new features, bug fixes

## Best Practices

1. **Version Bumps**: Bump version before release
2. **Tag Images**: Always tag images with version
3. **Git Tags**: Tag Git commits with version
4. **Documentation**: Update docs when version changes
5. **Compatibility**: Document compatibility requirements
