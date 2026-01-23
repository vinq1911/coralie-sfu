# Admin API Dockerfile
# Purpose: Build admin-api service container
# If you are an AI agent: Keep Dockerfile minimal, use multi-stage builds if needed.

FROM golang:1.25-alpine AS builder

WORKDIR /build

# Copy go mod files
COPY go.mod go.sum ./
RUN go mod download

# Copy source
COPY . .

# Build
RUN CGO_ENABLED=0 GOOS=linux go build -o /bin/admin-api ./cmd/admin-api

# Final stage
FROM alpine:latest

RUN apk --no-cache add ca-certificates

WORKDIR /app

COPY --from=builder /bin/admin-api /app/admin-api

EXPOSE 8090

CMD ["/app/admin-api"]
