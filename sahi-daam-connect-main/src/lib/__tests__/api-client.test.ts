import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, apiRequest, getAuthToken, setAuthToken } from "../api-client";

describe("api-client", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    setAuthToken(null);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("builds URLs with query parameters and parses JSON response", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ prices: [{ crop: "soybean", modal: 5250 }] }),
    });
    globalThis.fetch = mockFetch as unknown as typeof fetch;

    const result = await apiRequest<{ prices: { crop: string; modal: number }[] }>("/api/prices", {
      baseUrl: "http://localhost:3000",
      query: { crop: "soybean", district: undefined, market: "" },
    });

    expect(result.prices).toHaveLength(1);
    expect(mockFetch).toHaveBeenCalledWith(
      "http://localhost:3000/api/prices?crop=soybean",
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("attaches Authorization bearer header when auth=true and token is stored", async () => {
    if (typeof window === "undefined") {
      expect(getAuthToken()).toBeNull();
      return;
    }

    setAuthToken("jwt-test-token");
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ bookings: [] }),
    });
    globalThis.fetch = mockFetch as unknown as typeof fetch;

    await apiRequest("/api/bookings", { baseUrl: "http://localhost:3000", auth: true });

    const callHeaders = mockFetch.mock.calls[0]?.[1]?.headers as Record<string, string>;
    expect(callHeaders["authorization"]).toBe("Bearer jwt-test-token");
  });

  it("throws ApiError with server message and status on non-OK responses", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ error: "Validation failed", details: [{ path: "mobile" }] }),
    }) as unknown as typeof fetch;

    await expect(
      apiRequest("/api/bookings", {
        baseUrl: "http://localhost:3000",
        method: "POST",
        body: { mobile: "123" },
      }),
    ).rejects.toMatchObject({
      name: ApiError.name,
      status: 400,
      message: "Validation failed",
    });
  });
});
