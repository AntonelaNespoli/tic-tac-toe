import { expect, it } from "vitest";
import { invitationText, serviceMessage } from "./onlineHelp";
it("shares only the game path and invitation", () => {
  const text = invitationText(
    "abc",
    "https://example.org/game/?private=1#hidden",
  );
  expect(text).toContain("https://example.org/game/");
  expect(text).toContain("abc");
  expect(text).not.toMatch(/private|hidden/);
});
it("keeps access errors distinct from a service quota", () => {
  const error = (code: string) => Object.assign(Error(), { code });
  expect(serviceMessage(error("permission-denied"), true)).toBe("");
  expect(serviceMessage(error("resource-exhausted"), true)).toContain("límite");
  expect(serviceMessage(null, false)).toContain("internet");
});
