import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "../../src/app/api/admin/providers/nvidia/status/route";
import { getAuth, isAuthConfigured } from "../../src/lib/auth";
import { getNvidiaPublicStatus } from "../../src/lib/nvidia/config";

vi.mock("../../src/lib/auth", () => ({
  getAuth: vi.fn(),
  isAuthConfigured: vi.fn()
}));

vi.mock("../../src/lib/nvidia/config", () => ({
  getNvidiaPublicStatus: vi.fn()
}));

const mockedGetAuth = vi.mocked(getAuth);
const mockedIsAuthConfigured = vi.mocked(isAuthConfigured);
const mockedGetStatus = vi.mocked(getNvidiaPublicStatus);

describe("GET /api/admin/providers/nvidia/status", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedIsAuthConfigured.mockReturnValue(true);
    mockedGetStatus.mockReturnValue({
      enabled: false,
      configured: false,
      capabilities: ["chat-inference"],
      provider: "nvidia-nim"
    });
  });

  it("returns 503 when authentication is not configured", async () => {
    mockedIsAuthConfigured.mockReturnValue(false);
    const response = await GET(new Request("https://novexa.example/api/admin/providers/nvidia/status"));
    expect(response.status).toBe(503);
    expect(mockedGetAuth).not.toHaveBeenCalled();
    expect(mockedGetStatus).not.toHaveBeenCalled();
  });

  it("returns 401 when no session exists", async () => {
    mockedGetAuth.mockReturnValue({
      api: { getSession: vi.fn().mockResolvedValue(null) }
    } as never);
    const response = await GET(new Request("https://novexa.example/api/admin/providers/nvidia/status"));
    expect(response.status).toBe(401);
    expect(mockedGetStatus).not.toHaveBeenCalled();
  });

  it("returns 403 for a non-platform administrator", async () => {
    mockedGetAuth.mockReturnValue({
      api: { getSession: vi.fn().mockResolvedValue({ user: { role: "teacher" } }) }
    } as never);
    const response = await GET(new Request("https://novexa.example/api/admin/providers/nvidia/status"));
    expect(response.status).toBe(403);
    expect(mockedGetStatus).not.toHaveBeenCalled();
  });

  it("returns only public status fields to a platform administrator", async () => {
    mockedGetAuth.mockReturnValue({
      api: { getSession: vi.fn().mockResolvedValue({ user: { role: "platform_admin" } }) }
    } as never);
    const response = await GET(new Request("https://novexa.example/api/admin/providers/nvidia/status"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(await response.json()).toEqual({
      provider: {
        enabled: false,
        configured: false,
        capabilities: ["chat-inference"],
        provider: "nvidia-nim"
      }
    });
  });

  it("does not return credentials or endpoint configuration", async () => {
    mockedGetAuth.mockReturnValue({
      api: { getSession: vi.fn().mockResolvedValue({ user: { role: "platform_admin" } }) }
    } as never);
    const response = await GET(new Request("https://novexa.example/api/admin/providers/nvidia/status"));
    const body = await response.text();
    expect(body).not.toContain("apiKey");
    expect(body).not.toContain("baseUrl");
    expect(body).not.toContain("test-secret");
  });
});
