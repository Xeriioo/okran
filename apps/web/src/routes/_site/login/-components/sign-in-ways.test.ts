import { describe, expect, it } from "vite-plus/test";

import type { Provider } from "@/hooks/use-identity-providers";

import { signInWays } from "./sign-in-ways";

const sso: Provider = {
  display_name: "Pocket ID",
  enabled: true,
  provider: "oidc",
};
const github: Provider = {
  display_name: "GitHub",
  enabled: false,
  provider: "github",
};

describe("signInWays", () => {
  it("leaves out providers that are not set up", () => {
    const ways = signInWays({ registration: "open" }, [sso, github]);
    expect(ways.providers).toEqual([sso]);
  });

  it("folds the password form only when a provider is the way in and sign-ups are closed", () => {
    expect(signInWays({ registration: "closed" }, [sso]).foldsPassword).toBe(
      true
    );
    expect(signInWays({ registration: "open" }, [sso]).foldsPassword).toBe(
      false
    );
    expect(signInWays({ registration: "invite" }, [sso]).foldsPassword).toBe(
      false
    );
  });

  it("never folds the only way in", () => {
    expect(signInWays({ registration: "closed" }, [github]).foldsPassword).toBe(
      false
    );
    expect(signInWays({ registration: "closed" }).foldsPassword).toBe(false);
  });

  it("offers everything when the server could not be asked", () => {
    expect(signInWays()).toEqual({
      canRegister: true,
      foldsPassword: false,
      providers: [],
    });
  });
});
