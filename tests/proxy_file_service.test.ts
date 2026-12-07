// The SOCKS pool comes from ProxyScrape's v4 account API with credentials, so the
// scrapers work from any server IP. The old v2 call used a per-subaccount auth= key
// that cannot be rotated; these pin the request shape and the line filter.
import axios from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProxyFileService } from "../classes/ProxyFileService";

describe("ProxyFileService.getProxiesApi", () => {
  const saved = { token: process.env.PROXYSCRAPE_API_TOKEN, sub: process.env.PROXYSCRAPE_SUBACCOUNT_ID };

  beforeEach(() => {
    process.env.PROXYSCRAPE_API_TOKEN = "test-token";
    delete process.env.PROXYSCRAPE_SUBACCOUNT_ID;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (saved.token === undefined) delete process.env.PROXYSCRAPE_API_TOKEN;
    else process.env.PROXYSCRAPE_API_TOKEN = saved.token;
    if (saved.sub === undefined) delete process.env.PROXYSCRAPE_SUBACCOUNT_ID;
    else process.env.PROXYSCRAPE_SUBACCOUNT_ID = saved.sub;
  });

  it("asks the v4 API for credentialed SOCKS lines with the token header", async () => {
    const get = vi.spyOn(axios, "get").mockResolvedValue({ data: "u1:p1@1.2.3.4:1080\r\nu2:p2@5.6.7.8:1080\n" });

    const lines = await ProxyFileService.getInstance().getProxiesApi();

    expect(lines).toEqual(["u1:p1@1.2.3.4:1080", "u2:p2@5.6.7.8:1080"]);
    const [url, config] = get.mock.calls[0] as [string, { headers: Record<string, string>; params: Record<string, unknown> }];
    expect(url).toBe("https://api.proxyscrape.com/v4/account/78dea9e0-f10b-4e87-b5df-8a5b7603ee10/datacenter_shared/proxy-list");
    expect(config.headers["api-token"]).toBe("test-token");
    expect(config.params).toMatchObject({ protocol: "socks", format: "credentials", credential_format: 2 });
  });

  it("uses PROXYSCRAPE_SUBACCOUNT_ID and drops lines that are not user:pass@ip:port", async () => {
    process.env.PROXYSCRAPE_SUBACCOUNT_ID = "other-sub";
    const get = vi.spyOn(axios, "get").mockResolvedValue({ data: '1.2.3.4:1080\n{"error":"x"}\nu:p@9.9.9.9:1080\n' });

    const lines = await ProxyFileService.getInstance().getProxiesApi();

    expect(lines).toEqual(["u:p@9.9.9.9:1080"]);
    expect(get.mock.calls[0][0]).toContain("/v4/account/other-sub/");
  });

  it("refuses to call the API without a token", async () => {
    delete process.env.PROXYSCRAPE_API_TOKEN;
    const get = vi.spyOn(axios, "get");

    await expect(ProxyFileService.getInstance().getProxiesApi()).rejects.toThrow(/PROXYSCRAPE_API_TOKEN/);
    expect(get).not.toHaveBeenCalled();
  });
});
