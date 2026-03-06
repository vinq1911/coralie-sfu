# Implementation Process

## Workflow

```
1. Task Setup  -->  2. Branch  -->  3. Implement  -->  4. Test  -->  5. PR  -->  6. Merge
```

## Steps

### 1. Task Setup

- Create task file from template: `task/templates/golang/IMPLEMENTATION.md`
- Place in `task/active/`
- Reference design doc if one exists

### 2. Branch

```bash
git checkout -b feat/<feature-name>
# or: fix/<bug-name>, refactor/<scope>
```

### 3. Implement

- Work in appropriate submodule: `submodules/<service>/`
- Follow file header convention (see `docs/standards/DOCUMENTATION.md`)
- Keep `.env.example` and `docker-compose.yaml` in sync if ports/config change

### 4. Test

```bash
# Unit tests in the service
cd submodules/<svc> && go test ./...

# Format check
cd submodules/<svc> && go fmt ./...

# Full test suite
make test

# Smoke test (docker-compose stack)
make dev-up && make smoke

# Integration tests
cd hack/integration && go test -v -count=1 ./...
```

### 5. Pull Request

- Use PR template (`.github/PULL_REQUEST_TEMPLATE.md`)
- Apply review checklist (`docs/review-checklist.md`)
- Verify control plane compliance if adding/modifying services

### 6. Post-Merge

- Move task from `task/active/` to `task/done/`
- Update `docs/architecture.md` if architecture changed
- Tag release if deploying: `make bump-patch`

## Service-Specific Notes

| Service | Special Considerations |
|---------|----------------------|
| edgegate | WebRTC/Pion changes need ICE testing |
| polycore | Room ownership/epoch logic is critical path |
| edgerelay | UDP port range (51000-51100) must stay in sync |
| roomdirectory | gRPC contract changes affect all services |
| admin-api | CORS and auth mode config |
| streamcaster | RTMP output testing |
