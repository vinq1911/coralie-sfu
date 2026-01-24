# Observability

**Purpose**: Describes health checks, metrics, logging, and monitoring capabilities of the Coralie SFU system.

**Scope**: Covers HTTP endpoints, metrics format, logging, and optional profiling.

**If you are an AI agent**: When adding new metrics or health checks, update this document and ensure all services implement them consistently.

## Health Checks

### HTTP Endpoint: `/healthz`

All services expose a health check endpoint:

```bash
curl http://localhost:8080/healthz
```

Response:
- `200 OK`: Service is healthy
- `503 Service Unavailable`: Service is unhealthy

Response body (JSON):
```json
{
  "status": "ok",
  "service": "edgegate",
  "version": "0.1.0"
}
```

### Kubernetes Integration

Deployments use `/healthz` for liveness and readiness probes:

```yaml
livenessProbe:
  httpGet:
    path: /healthz
    port: 8080
  initialDelaySeconds: 10
  periodSeconds: 10

readinessProbe:
  httpGet:
    path: /healthz
    port: 8080
  initialDelaySeconds: 5
  periodSeconds: 5
```

## Metrics

### HTTP Endpoint: `/metrics`

All services expose Prometheus-compatible metrics:

```bash
curl http://localhost:8080/metrics
```

### Standard Metrics

Every service exposes:

- `http_requests_total`: Total HTTP requests (counter)
- `http_request_duration_seconds`: HTTP request duration (histogram)
- `http_requests_in_flight`: Current in-flight requests (gauge)
- `go_goroutines`: Number of goroutines (gauge)
- `go_memstats_*`: Go memory statistics (gauges)

### Service-Specific Metrics

#### EdgeGate
- `webrtc_connections_total`: Total WebRTC connections
- `webrtc_connections_active`: Active WebRTC connections
- `rtp_packets_received_total`: RTP packets received
- `rtcp_packets_received_total`: RTCP packets received

#### PolyCore
- `program_streams_active`: Active program streams
- `rendition_switches_total`: Rendition switches
- `keyframes_generated_total`: Keyframes generated
- `active_speaker_changes_total`: Active speaker changes
- `rooms_active`: Number of active rooms (for autoscaling input)
- `capacity_used_ratio`: Capacity utilization ratio (0.0-1.0, for autoscaling input)
- `overloaded`: Boolean flag indicating if instance is overloaded (for autoscaling input)

**PolyCore Presence Fields** (published to Redis):
- `instance_id`: Stable PolyCore instance identifier
- `grpc_addr`: Public gRPC address for this instance
- `rooms_active`: Current number of active rooms
- `capacity_used_ratio`: Capacity utilization (min(1.0, rooms_active / soft_capacity))
- `overloaded`: True if rooms_active >= hard_capacity
- `updated_at_unix_ms`: Last update timestamp (Unix milliseconds)

**Autoscaling Metrics**:
- `rooms_active`: Used to determine when to scale up/down
- `capacity_used_ratio`: Used to determine capacity pressure
- `overloaded`: Used to trigger immediate scale-up

#### EdgeRelay
- `program_flows_active`: Active program flows
- `udp_packets_replicated_total`: UDP packets replicated
- `flow_registrations_total`: Flow registrations
- `epoch_validations_total`: Epoch validations

#### EdgePop
- `webrtc_connections_total`: Total WebRTC connections
- `webrtc_connections_active`: Active WebRTC connections
- `keyframe_requests_total`: Keyframe requests
- `rendition_switches_total`: Rendition switches

#### StreamCaster
- `rtmp_streams_active`: Active RTMP streams
- `rtmp_packets_sent_total`: RTMP packets sent
- `h264_frames_processed_total`: H.264 frames processed

#### RoomDirectory
- `rooms_active`: Active rooms
- `lease_acquisitions_total`: Lease acquisitions
- `lease_releases_total`: Lease releases
- `grpc_requests_total`: gRPC requests (by method)

### Prometheus Scraping

Configure Prometheus to scrape metrics:

```yaml
scrape_configs:
  - job_name: 'coralie-sfu'
    kubernetes_sd_configs:
      - role: pod
        namespaces:
          names:
            - coralie-sfu
    relabel_configs:
      - source_labels: [__meta_kubernetes_pod_label_app]
        action: keep
        regex: coralie-sfu-.*
```

## Logging

### Log Format

Structured logging (JSON or text based on `LOG_LEVEL`):

```
2024-01-15T10:30:45Z INFO service=edgegate msg="HTTP server started" addr=:8080
```

### Log Levels

- `debug`: Detailed debugging information
- `info`: General informational messages
- `warn`: Warning messages
- `error`: Error messages

Set via `LOG_LEVEL` environment variable.

### Log Fields

Standard fields:
- `timestamp`: ISO 8601 timestamp
- `level`: Log level
- `service`: Service name
- `msg`: Log message
- Additional context fields as needed

### Development Mode

When `DEV_MODE=1`:
- More verbose logging
- Human-readable format (non-JSON)
- Stack traces on errors

## Profiling (Optional)

### pprof Endpoints

Services may expose pprof endpoints (if enabled):

```bash
# CPU profile
go tool pprof http://localhost:8080/debug/pprof/profile

# Heap profile
go tool pprof http://localhost:8080/debug/pprof/heap

# Goroutine profile
go tool pprof http://localhost:8080/debug/pprof/goroutine
```

Enable via `ENABLE_PPROF=1` (if implemented).

## Distributed Tracing (Future)

Planned integration:
- OpenTelemetry
- Trace context propagation
- Span annotations for RTP/RTCP flows

## Alerting

### Key Metrics to Alert On

- `http_requests_total` rate increase (potential DDoS)
- `go_goroutines` spike (goroutine leak)
- `go_memstats_alloc_bytes` growth (memory leak)
- Health check failures (`/healthz` returning 503)
- Service-specific metrics (e.g., `webrtc_connections_active` drop)

### Example Alert Rules

```yaml
groups:
  - name: coralie_sfu
    rules:
      - alert: HighErrorRate
        expr: rate(http_requests_total{status=~"5.."}[5m]) > 0.1
        for: 5m
        annotations:
          summary: "High error rate in {{ $labels.service }}"

      - alert: ServiceDown
        expr: up{job="coralie-sfu"} == 0
        for: 1m
        annotations:
          summary: "Service {{ $labels.service }} is down"
```

## Monitoring Dashboards

### Grafana Dashboards

Recommended panels:
- Request rate and latency
- Active connections (WebRTC)
- Program flows (EdgeRelay)
- Active rooms (RoomDirectory)
- Resource usage (CPU, memory)
- Error rates

### Service-Specific Dashboards

- **EdgeGate/EdgePop**: WebRTC connection metrics
- **PolyCore**: Program stream metrics, active speaker
- **EdgeRelay**: UDP replication metrics, flow counts
- **RoomDirectory**: Lease metrics, room counts
- **StreamCaster**: RTMP stream metrics

## Best Practices

1. **Log Levels**: Use appropriate log levels (don't log at debug in production)
2. **Metrics Cardinality**: Avoid high-cardinality labels
3. **Sampling**: Consider sampling for high-volume metrics
4. **Retention**: Configure appropriate retention for metrics and logs
5. **Privacy**: Don't log sensitive data (tokens, keys, etc.)
