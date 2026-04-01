const AUTH_URL = "https://api.parasut.com/oauth/token";
const BASE_URL = "https://api.parasut.com/v4";
const TIMEOUT = 15_000;

export class ParasutClient {
  private clientId: string;
  private clientSecret: string;
  private companyId: string;
  private accessToken: string | null = null;
  private tokenExpiry = 0;

  constructor() {
    this.clientId = process.env.PARASUT_CLIENT_ID ?? "";
    this.clientSecret = process.env.PARASUT_CLIENT_SECRET ?? "";
    this.companyId = process.env.PARASUT_COMPANY_ID ?? "";
    if (!this.clientId || !this.clientSecret || !this.companyId) {
      throw new Error(
        "Environment variables PARASUT_CLIENT_ID, PARASUT_CLIENT_SECRET, and PARASUT_COMPANY_ID are required. " +
        "Get your credentials at https://apidocs.parasut.com/"
      );
    }
  }

  get companyIdValue(): string {
    return this.companyId;
  }

  private async authenticate(): Promise<string> {
    if (this.accessToken && Date.now() < this.tokenExpiry) {
      return this.accessToken;
    }

    const response = await fetch(AUTH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: this.clientId,
        client_secret: this.clientSecret,
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Parasut OAuth error ${response.status}: ${text}`);
    }

    const data = await response.json() as { access_token: string; expires_in: number };
    this.accessToken = data.access_token;
    this.tokenExpiry = Date.now() + (data.expires_in - 60) * 1000;
    return this.accessToken;
  }

  async request(method: string, path: string, body?: unknown): Promise<unknown> {
    const token = await this.authenticate();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT);

    try {
      const response = await fetch(`${BASE_URL}/${this.companyId}${path}`, {
        method,
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!response.ok) {
        const text = await response.text();
        throw new Error(`Parasut HTTP ${response.status}: ${text}`);
      }

      return response.json();
    } catch (error) {
      clearTimeout(timer);
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new Error("Parasut: request timeout (15s). Try again later.");
      }
      throw error;
    }
  }
}
