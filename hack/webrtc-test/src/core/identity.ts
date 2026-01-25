/**
 * Identity management for EdgeGate client.
 * Purpose: Generate keypairs, sign messages.
 */

export class Identity {
  private privateKey: CryptoKey;
  private publicKeyB64: string;

  constructor(privateKey: CryptoKey, publicKeyB64: string) {
    this.privateKey = privateKey;
    this.publicKeyB64 = publicKeyB64;
  }

  /**
   * Generate a new Ed25519 identity.
   */
  static async generate(): Promise<Identity> {
    console.log("[Identity] Generating Ed25519 keypair...");
    // For now, use a stub. Full WebCrypto Ed25519 requires polyfill or Web Crypto
    // In production, use libsodium.js or similar for Ed25519
    const keyPair = await crypto.subtle.generateKey(
      { name: "Ed25519" },
      true,
      ["sign", "verify"]
    );

    // Export public key as raw bytes
    const publicKeyRaw = await crypto.subtle.exportKey(
      "raw",
      keyPair.publicKey
    );

    // Convert raw bytes to base64
    // Ed25519 public keys are 32 bytes
    const publicKeyArray = new Uint8Array(publicKeyRaw);
    const publicKeyB64 = btoa(String.fromCharCode(...publicKeyArray));

    console.log("[Identity] Keypair generated, public key length:", publicKeyB64.length, "chars (base64)");
    console.log("[Identity] Public key (first 20 chars):", publicKeyB64.substring(0, 20) + "...");

    return new Identity(keyPair.privateKey, publicKeyB64);
  }

  /**
   * Sign a message (returns base64-encoded signature).
   */
  async sign(message: string): Promise<string> {
    console.log("[Identity] Signing message:", message);
    const encoded = new TextEncoder().encode(message);
    const sig = await crypto.subtle.sign(
      "Ed25519",
      this.privateKey,
      encoded
    );
    const signatureB64 = btoa(String.fromCharCode(...new Uint8Array(sig)));
    console.log("[Identity] Signature created, length:", signatureB64.length, "chars (base64)");
    return signatureB64;
  }

  /**
   * Get public key as base64 string.
   */
  getPublicKeyB64(): string {
    return this.publicKeyB64;
  }
}
