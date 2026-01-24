// Package main is the CLI tool for EdgeGate testing and automation.
// Purpose: Identity generation, signing, nonce requests, token exchange.
// Key responsibilities:
//   - keygen: Generate Ed25519 keypair
//   - sign: Sign a message
//   - auth nonce: Request nonce from EdgeGate
//   - auth token: Exchange signature for JWT
// Imports: stdlib (crypto, encoding, json, fmt, flag)
// If you are an AI agent: Reuse auth packages from edgegate for consistency.

package main

import (
	"crypto/ed25519"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"
	"strconv"
	"time"
)

func main() {
	if len(os.Args) < 2 {
		printUsage()
		os.Exit(1)
	}

	command := os.Args[1]

	switch command {
	case "keygen":
		cmdKeygen()
	case "sign":
		cmdSign()
	case "auth":
		if len(os.Args) < 3 {
			fmt.Println("Usage: coralie-sfu-cli auth <nonce|token>")
			os.Exit(1)
		}
		subcommand := os.Args[2]
		switch subcommand {
		case "nonce":
			cmdAuthNonce()
		case "token":
			cmdAuthToken()
		default:
			fmt.Printf("Unknown subcommand: %s\n", subcommand)
			os.Exit(1)
		}
	default:
		fmt.Printf("Unknown command: %s\n", command)
		os.Exit(1)
	}
}

func printUsage() {
	fmt.Println(`
Coralie SFU CLI - Testing and Automation Tool

Commands:
  keygen          Generate a new Ed25519 keypair
  sign            Sign a message with private key
  auth nonce      Request nonce from EdgeGate
  auth token      Exchange signature for JWT token

Examples:
  coralie-sfu-cli keygen
  coralie-sfu-cli sign --private-key <key> --message "<message>"
  coralie-sfu-cli auth nonce --edgegate http://localhost:8080
  coralie-sfu-cli auth token --edgegate http://localhost:8080 \
    --public-key <key> --room my-room --display-name "Alice" \
    --signature <sig> --timestamp $(date +%s000)
`)
}

// cmdKeygen generates a new keypair
func cmdKeygen() {
	pubKey, privKey, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		log.Fatalf("Failed to generate keypair: %v", err)
	}

	pubKeyB64 := base64.StdEncoding.EncodeToString(pubKey)
	privKeyB64 := base64.StdEncoding.EncodeToString(privKey)

	output := map[string]string{
		"public_key":  pubKeyB64,
		"private_key": privKeyB64,
	}

	jsonOut, _ := json.MarshalIndent(output, "", "  ")
	fmt.Println(string(jsonOut))
}

// cmdSign signs a message
func cmdSign() {
	fs := flag.NewFlagSet("sign", flag.ExitOnError)
	privKeyStr := fs.String("private-key", "", "Private key (base64)")
	message := fs.String("message", "", "Message to sign")
	fs.Parse(os.Args[3:])

	if *privKeyStr == "" || *message == "" {
		fmt.Println("Required: --private-key <key> --message <msg>")
		os.Exit(1)
	}

	privKey, err := base64.StdEncoding.DecodeString(*privKeyStr)
	if err != nil {
		log.Fatalf("Failed to decode private key: %v", err)
	}

	sig := ed25519.Sign(ed25519.PrivateKey(privKey), []byte(*message))
	sigB64 := base64.StdEncoding.EncodeToString(sig)

	output := map[string]string{
		"signature": sigB64,
		"message":   *message,
	}

	jsonOut, _ := json.MarshalIndent(output, "", "  ")
	fmt.Println(string(jsonOut))
}

// cmdAuthNonce requests a nonce from EdgeGate
func cmdAuthNonce() {
	fs := flag.NewFlagSet("nonce", flag.ExitOnError)
	edgeGateURL := fs.String("edgegate", "http://localhost:8080", "EdgeGate URL")
	fs.Parse(os.Args[3:])

	resp, err := http.Get(*edgeGateURL + "/api/v1/auth/nonce")
	if err != nil {
		log.Fatalf("Failed to get nonce: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		log.Fatalf("Status %d", resp.StatusCode)
	}

	var nonceResp map[string]interface{}
	json.NewDecoder(resp.Body).Decode(&nonceResp)

	jsonOut, _ := json.MarshalIndent(nonceResp, "", "  ")
	fmt.Println(string(jsonOut))
}

// cmdAuthToken exchanges signature for token
func cmdAuthToken() {
	fs := flag.NewFlagSet("token", flag.ExitOnError)
	edgeGateURL := fs.String("edgegate", "http://localhost:8080", "EdgeGate URL")
	roomID := fs.String("room", "", "Room ID")
	displayName := fs.String("display-name", "", "Display name")
	publicKey := fs.String("public-key", "", "Public key (base64)")
	signature := fs.String("signature", "", "Signature (base64)")
	timestamp := fs.String("timestamp", "", "Timestamp (Unix ms)")
	fs.Parse(os.Args[3:])

	if *roomID == "" || *displayName == "" || *publicKey == "" || *signature == "" || *timestamp == "" {
		fmt.Println("Required: --room --display-name --public-key --signature --timestamp")
		os.Exit(1)
	}

	ts, _ := strconv.ParseInt(*timestamp, 10, 64)

	tokenReq := map[string]interface{}{
		"room_id":      *roomID,
		"display_name": *displayName,
		"public_key":   *publicKey,
		"signature":    *signature,
		"timestamp":    ts,
	}

	reqBody, _ := json.Marshal(tokenReq)

	resp, err := http.Post(
		*edgeGateURL+"/api/v1/auth/token",
		"application/json",
		nil,
	)
	if err != nil {
		log.Fatalf("Failed to get token: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		log.Fatalf("Status %d", resp.StatusCode)
	}

	var tokenResp map[string]interface{}
	json.NewDecoder(resp.Body).Decode(&tokenResp)

	jsonOut, _ := json.MarshalIndent(tokenResp, "", "  ")
	fmt.Println(string(jsonOut))
}
