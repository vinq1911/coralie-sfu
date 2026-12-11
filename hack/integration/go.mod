module github.com/coralie-sfu/coralie-sfu-workdir/hack/integration

go 1.26.0

toolchain go1.26.12

require (
	github.com/coralie-sfu/coralie-sfu-polycore v0.0.0-00010101000000-000000000000
	github.com/coralie-sfu/coralie-sfu-roomdirectory v0.0.0-00010101000000-000000000000
	github.com/coralie-sfu/coralie-sfu-workdir/docs/protocol/proto/gen v0.0.0-00010101000000-000000000000
	google.golang.org/grpc v1.86.0
)

require (
	github.com/cespare/xxhash/v2 v2.3.0 // indirect
	github.com/dgryski/go-rendezvous v0.0.0-20200823014737-9f7001d12a5f // indirect
	github.com/pion/randutil v0.1.0 // indirect
	github.com/pion/rtp v1.8.3 // indirect
	github.com/redis/go-redis/v9 v9.17.2 // indirect
	golang.org/x/net v0.65.0 // indirect
	golang.org/x/sys v0.51.0 // indirect
	golang.org/x/text v0.45.0 // indirect
	google.golang.org/genproto/googleapis/rpc v0.0.0-20260921155816-b14227669459 // indirect
	google.golang.org/protobuf v1.36.12 // indirect
)

replace github.com/coralie-sfu/coralie-sfu-admin-api => ../../submodules/admin-api

replace github.com/coralie-sfu/coralie-sfu-polycore => ../../submodules/polycore

replace github.com/coralie-sfu/coralie-sfu-roomdirectory => ../../submodules/roomdirectory

replace github.com/coralie-sfu/coralie-sfu-workdir/docs/protocol/proto/gen => ../../docs/protocol/proto/gen
