import { afterEach, describe, expect, it, vi } from "vitest";
import { publicSourcingAccount, publicSourcingOn } from "./public-sourcing";

afterEach(() => vi.unstubAllEnvs());

describe("free public sourcing check switch", () => {
  it("is off while ROCCO_PUBLIC_SOURCING_ACCOUNT is unset or blank", () => {
    vi.stubEnv("ROCCO_PUBLIC_SOURCING_ACCOUNT", "");
    expect(publicSourcingOn()).toBe(false);
    vi.stubEnv("ROCCO_PUBLIC_SOURCING_ACCOUNT", "   ");
    expect(publicSourcingAccount()).toBeNull();
    expect(publicSourcingOn()).toBe(false);
  });
  it("is on once an account is set", () => {
    vi.stubEnv("ROCCO_PUBLIC_SOURCING_ACCOUNT", " acct-1 ");
    expect(publicSourcingAccount()).toBe("acct-1");
    expect(publicSourcingOn()).toBe(true);
  });
});
