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

    return new Identity(keyPair.privateKey, publicKeyB64);
  }

  /**
   * Sign a message (returns base64-encoded signature).
   */
  async sign(message: string): Promise<string> {
    const encoded = new TextEncoder().encode(message);
    const sig = await crypto.subtle.sign(
      "Ed25519",
      this.privateKey,
      encoded
    );
    return btoa(String.fromCharCode(...new Uint8Array(sig)));
  }

  /**
   * Get public key as base64 string.
   */
  getPublicKeyB64(): string {
    return this.publicKeyB64;
  }
}
