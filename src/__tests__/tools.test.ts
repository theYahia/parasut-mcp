import { describe, it, expect, vi, beforeEach } from "vitest";

const mockFetch = vi.fn();
global.fetch = mockFetch;

process.env.PARASUT_CLIENT_ID = "test-client-id";
process.env.PARASUT_CLIENT_SECRET = "test-client-secret";
process.env.PARASUT_COMPANY_ID = "12345";

function mockOAuth() {
  mockFetch.mockResolvedValueOnce({
    ok: true,
    json: async () => ({ access_token: "test-token", expires_in: 7200 }),
  });
}

describe("parasut-mcp tools", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  it("ParasutClient authenticates via OAuth 2.0", async () => {
    mockOAuth();
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ data: [] }),
    });
    const { ParasutClient } = await import("../client.js");
    const client = new ParasutClient();
    await client.request("GET", "/contacts");
    // First call is OAuth, second is the actual request
    expect(mockFetch).toHaveBeenCalledTimes(2);
    const oauthCall = mockFetch.mock.calls[0];
    expect(oauthCall[0]).toContain("oauth/token");
  });

  it("list_contacts returns contacts", async () => {
    mockOAuth();
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ data: [{ id: "1", attributes: { name: "Test Co" } }] }),
    });
    const { ParasutClient } = await import("../client.js");
    const client = new ParasutClient();
    const result = await client.request("GET", "/contacts") as any;
    expect(result.data[0].attributes.name).toBe("Test Co");
  });

  it("create_contact sends JSON:API body", async () => {
    mockOAuth();
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ data: { id: "2", type: "contacts", attributes: { name: "New Contact" } } }),
    });
    const { ParasutClient } = await import("../client.js");
    const client = new ParasutClient();
    const result = await client.request("POST", "/contacts", {
      data: { type: "contacts", attributes: { name: "New Contact", contact_type: "customer" } },
    }) as any;
    expect(result.data.attributes.name).toBe("New Contact");
  });

  it("list_sales_invoices returns invoices", async () => {
    mockOAuth();
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ data: [{ id: "inv1", attributes: { net_total: "1000" } }] }),
    });
    const { ParasutClient } = await import("../client.js");
    const client = new ParasutClient();
    const result = await client.request("GET", "/sales_invoices") as any;
    expect(result.data).toHaveLength(1);
  });

  it("handles HTTP errors gracefully", async () => {
    mockOAuth();
    mockFetch.mockResolvedValueOnce({
      ok: false, status: 422, text: async () => "Validation Error",
    });
    const { ParasutClient } = await import("../client.js");
    const client = new ParasutClient();
    await expect(client.request("POST", "/sales_invoices", {})).rejects.toThrow("Parasut HTTP 422");
  });

  it("throws when env vars missing", async () => {
    const orig = process.env.PARASUT_CLIENT_ID;
    delete process.env.PARASUT_CLIENT_ID;
    const { ParasutClient } = await import("../client.js");
    expect(() => new ParasutClient()).toThrow("PARASUT_CLIENT_ID");
    process.env.PARASUT_CLIENT_ID = orig;
  });

  it("reuses cached OAuth token", async () => {
    mockOAuth();
    mockFetch.mockResolvedValueOnce({ ok: true, json: async () => ({ data: [] }) });
    const { ParasutClient } = await import("../client.js");
    const client = new ParasutClient();
    await client.request("GET", "/contacts");
    // Second request should reuse token
    mockFetch.mockResolvedValueOnce({ ok: true, json: async () => ({ data: [] }) });
    await client.request("GET", "/products");
    // OAuth called once, two API calls = 3 total
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });
});
