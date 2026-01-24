/**
 * Token client for EdgeGate authentication.
 * Purpose: Fetch nonce, exchange for token.
 */

export interface NonceResponse {
  nonce: string;
  expires_at: number;
}

export interface TokenRequest {
  room_id: string;
  display_name: string;
  public_key: string;
  signature: string;
  timestamp: number;
}

export interface ICEServer {
  urls: string[];
  username?: string;
  credential?: string;
  credentialType?: string;
}

export interface TokenResponse {
  token: string;
  iceServers: ICEServer[];
  ws_url: string;
  room_id: string;
  participant_id: string;
}

export class TokenClient {
  private baseUrl: string;

  constructor(edgeGateUrl: string) {
    this.baseUrl = edgeGateUrl.replace(/\/$/, "");
  }

  /**
   * Get a nonce challenge.
   */
  async getNonce(): Promise<string> {
    const resp = await fetch(`${this.baseUrl}/api/v1/auth/nonce`);
    if (!resp.ok) throw new Error("Failed to get nonce");
    const data = (await resp.json()) as NonceResponse;
    return data.nonce;
  }

  /**
   * Exchange signature for token.
   */
  async getToken(req: TokenRequest): Promise<TokenResponse> {
    const resp = await fetch(`${this.baseUrl}/api/v1/auth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req),
    });
    if (!resp.ok) throw new Error("Failed to get token");
    return (await resp.json()) as TokenResponse;
  }
}
