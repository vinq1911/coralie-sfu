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
    const url = `${this.baseUrl}/api/v1/auth/nonce`;
    console.log("[TokenClient] GET", url);
    const resp = await fetch(url);
    if (!resp.ok) {
      const errorText = await resp.text();
      console.error("[TokenClient] Nonce request failed:", resp.status, resp.statusText, errorText);
      throw new Error(`Failed to get nonce: ${resp.status} ${resp.statusText}`);
    }
    const data = (await resp.json()) as NonceResponse;
    console.log("[TokenClient] Nonce response:", { nonce: data.nonce.substring(0, 16) + "...", expires_at: data.expires_at });
    return data.nonce;
  }

  /**
   * Exchange signature for token.
   */
  async getToken(req: TokenRequest): Promise<TokenResponse> {
    const url = `${this.baseUrl}/api/v1/auth/token`;
    console.log("[TokenClient] POST", url);
    console.log("[TokenClient] Request payload:", {
      room_id: req.room_id,
      display_name: req.display_name,
      public_key: req.public_key.substring(0, 20) + "...",
      signature: req.signature.substring(0, 20) + "...",
      timestamp: req.timestamp,
    });
    
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req),
    });
    
    if (!resp.ok) {
      const errorText = await resp.text();
      console.error("[TokenClient] Token request failed:", resp.status, resp.statusText, errorText);
      throw new Error(`Failed to get token: ${resp.status} ${resp.statusText} - ${errorText}`);
    }
    
    const data = (await resp.json()) as TokenResponse;
    console.log("[TokenClient] Token response:", {
      token: data.token.substring(0, 20) + "...",
      ws_url: data.ws_url,
      room_id: data.room_id,
      participant_id: data.participant_id.substring(0, 20) + "...",
      iceServers: data.iceServers.length,
    });
    return data;
  }
}
