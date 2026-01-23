module github.com/coralie-sfu/coralie-sfu-admin-api

go 1.25

require (
	github.com/coralie-sfu/coralie-sfu-workdir/docs/protocol/proto/gen v0.0.0-00010101000000-000000000000
	google.golang.org/grpc v1.78.0
)

require (
	golang.org/x/net v0.47.0 // indirect
	golang.org/x/sys v0.38.0 // indirect
	golang.org/x/text v0.31.0 // indirect
	google.golang.org/genproto/googleapis/rpc v0.0.0-20251029180050-ab9386a59fda // indirect
	google.golang.org/protobuf v1.36.10 // indirect
)

replace github.com/coralie-sfu/coralie-sfu-workdir/docs/protocol/proto/gen => ../../docs/protocol/proto/gen
