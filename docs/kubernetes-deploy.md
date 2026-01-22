# Kubernetes Deployment Guide

**Purpose**: Describes how to deploy the Coralie SFU system to Kubernetes using Kustomize.

**Scope**: Covers base and overlay configurations, deployment procedures, and operational considerations.

**If you are an AI agent**: When adding new services or changing Kubernetes configs, update this document and the Kustomize files in `deploy/k8s/`.

## Overview

The deployment uses Kustomize for configuration management:

- **Base**: Common configuration for all environments
- **Overlays**: Environment-specific customizations (e.g., `dev`, `prod`)

## Prerequisites

- Kubernetes cluster access
- kubectl configured
- Kustomize installed (or use `kubectl apply -k`)

## Directory Structure

```
deploy/k8s/
├── base/
│   ├── edgegate/
│   │   ├── deployment.yaml
│   │   ├── service.yaml
│   │   ├── configmap.yaml
│   │   └── kustomization.yaml
│   ├── polycore/
│   ├── edgerelay/
│   ├── edgepop/
│   ├── streamcaster/
│   ├── roomdirectory/
│   └── kustomization.yaml
└── overlays/
    └── dev/
        ├── kustomization.yaml
        └── patches/
```

## Base Configuration

### Apply Base (All Services)

```bash
kubectl apply -k deploy/k8s/base
```

### Apply Individual Service (Base)

```bash
kubectl apply -k deploy/k8s/base/edgegate
```

Or use Make:

```bash
make k8s-apply-all
make k8s-apply-edgegate
```

## Dev Overlay

The `dev` overlay customizes for development:

- Image tags → `:dev`
- Replicas → 1
- Low resource requests
- NodePort or port-forward friendly
- `LOG_LEVEL=debug`, `DEV_MODE=1`

### Apply Dev Overlay

```bash
kubectl apply -k deploy/k8s/overlays/dev
```

Or use Make:

```bash
make k8s-dev-apply-all
make k8s-dev-apply-edgegate
```

## Configuration

### Environment Variables

Set via ConfigMap and environment variables in Deployment:

- `HTTP_PORT`: HTTP server port
- `GRPC_PORT`: gRPC server port (RoomDirectory, EdgeRelay)
- `LOG_LEVEL`: Logging level
- `DEV_MODE`: Development mode flag
- `DOCKER_REGISTRY`: Image registry (from .env)
- `DOCKER_TAG`: Image tag (from .env)

### Image Configuration

Images follow the pattern:
```
$(DOCKER_REGISTRY)/coralie-sfu-<service>:$(DOCKER_TAG)
```

Set in `.env`:
```bash
DOCKER_REGISTRY=reg.r.lastbot.com
DOCKER_TAG=0.1.0
```

### Namespace

Default namespace: `coralie-sfu`

Set via `.env`:
```bash
K8S_NAMESPACE=coralie-sfu
```

Apply to specific namespace:

```bash
kubectl apply -k deploy/k8s/base -n coralie-sfu
```

## Service Access

### Port Forwarding

Forward HTTP port:

```bash
kubectl port-forward -n coralie-sfu deployment/edgegate 8080:8080
```

Forward gRPC port:

```bash
kubectl port-forward -n coralie-sfu deployment/roomdirectory 9090:9090
```

### NodePort (Dev Overlay)

Dev overlay may expose services via NodePort. Check service:

```bash
kubectl get svc -n coralie-sfu edgegate
```

### LoadBalancer

For production, use LoadBalancer or Ingress:

```yaml
# In overlay, patch service type
apiVersion: v1
kind: Service
spec:
  type: LoadBalancer
```

## Monitoring

### Health Checks

All services expose `/healthz`:

```bash
kubectl port-forward -n coralie-sfu deployment/edgegate 8080:8080
curl http://localhost:8080/healthz
```

### Metrics

All services expose `/metrics`:

```bash
curl http://localhost:8080/metrics
```

Configure Prometheus scraping (if available).

## Scaling

### Horizontal Scaling

Scale a service:

```bash
kubectl scale -n coralie-sfu deployment/edgegate --replicas=3
```

### Resource Limits

Adjust in deployment or overlay:

```yaml
resources:
  requests:
    cpu: 100m
    memory: 128Mi
  limits:
    cpu: 500m
    memory: 512Mi
```

## Updates

### Rolling Update

Update image tag:

```bash
# Set new tag in .env
DOCKER_TAG=0.2.0

# Rebuild and push
make docker-build-all
make docker-push-all

# Update deployment
kubectl set image -n coralie-sfu deployment/edgegate \
  edgegate=reg.r.lastbot.com/coralie-sfu-edgegate:0.2.0
```

### Kustomize Image Update

In overlay, set image:

```yaml
images:
  - name: reg.r.lastbot.com/coralie-sfu-edgegate
    newTag: 0.2.0
```

Then apply:

```bash
kubectl apply -k deploy/k8s/overlays/dev
```

## Troubleshooting

### Check Pod Status

```bash
kubectl get pods -n coralie-sfu
kubectl describe pod -n coralie-sfu <pod-name>
```

### View Logs

```bash
kubectl logs -n coralie-sfu deployment/edgegate
kubectl logs -n coralie-sfu deployment/edgegate -f  # follow
```

### Debug Container

```bash
kubectl exec -it -n coralie-sfu deployment/edgegate -- /bin/sh
```

### Check ConfigMap

```bash
kubectl get configmap -n coralie-sfu
kubectl describe configmap -n coralie-sfu edgegate-config
```

## Production Considerations

1. **Resource Limits**: Set appropriate CPU/memory limits
2. **Replicas**: Scale based on load
3. **Persistent Storage**: If RoomDirectory needs persistence
4. **Network Policies**: Restrict inter-pod communication
5. **TLS/mTLS**: Enable for gRPC and HTTP (future)
6. **Monitoring**: Integrate with Prometheus/Grafana
7. **Logging**: Centralized logging (e.g., Loki)

## Custom Overlays

Create custom overlay for staging/prod:

```bash
mkdir -p deploy/k8s/overlays/prod
```

Create `kustomization.yaml`:

```yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

bases:
  - ../../base

patches:
  - replicas: 3
  - resources: high
  - imageTag: prod
```

Apply:

```bash
kubectl apply -k deploy/k8s/overlays/prod
```
