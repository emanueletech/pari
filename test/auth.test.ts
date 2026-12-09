import { describe, expect, it } from "vitest";
import { signInitData, validateInitData } from "../worker/src/auth";

const TOKEN = "123456:TEST-token";
const user = JSON.stringify({ id: 42, first_name: "Marco", language_code: "it" });

describe("initData", () => {
  it("accepts data signed with the bot token", async () => {
    const now = Math.floor(Date.now() / 1000);
    const raw = await signInitData({ user, auth_date: String(now), chat_instance: "-123", chat_type: "group", start_param: "open" }, TOKEN);
    const init = await validateInitData(raw, TOKEN);
    expect(init?.user.id).toBe(42);
    expect(init?.chatInstance).toBe("-123");
    expect(init?.chatType).toBe("group");
  });
  it("rejects tampered data, wrong token and old data", async () => {
    const now = Math.floor(Date.now() / 1000);
    const raw = await signInitData({ user, auth_date: String(now) }, TOKEN);
    expect(await validateInitData(raw.replace("Marco", "Mallory"), TOKEN)).toBeNull();
    expect(await validateInitData(raw, "999:other")).toBeNull();
    const old = await signInitData({ user, auth_date: String(now - 30 * 86400) }, TOKEN);
    expect(await validateInitData(old, TOKEN)).toBeNull();
    expect(await validateInitData("", TOKEN)).toBeNull();
  });
});
