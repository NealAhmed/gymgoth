import { describe, expect, it } from "vitest";
import { friendlyAiError } from "@/lib/ai/errors";

describe("friendlyAiError", () => {
  it("explains free-tier quota errors", () => {
    expect(friendlyAiError(new Error("429 RESOURCE_EXHAUSTED: Quota exceeded"))).toMatch(/free AI quota/);
  });
  it("explains bad keys", () => {
    expect(friendlyAiError(new Error("API key not valid"))).toMatch(/key was rejected/);
  });
  it("passes other errors through", () => {
    expect(friendlyAiError(new Error("boom"))).toBe("boom");
  });
});
