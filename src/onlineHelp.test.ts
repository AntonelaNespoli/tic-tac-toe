import { expect, it } from "vitest";
import { invitationText, rematchDelay, serviceMessage } from "./onlineHelp";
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

it.each([
  "Invitation expired",
  "Stale round",
  "Stale move",
  "Incomplete round",
  "aborted",
  "failed-precondition",
])("keeps %s inline without interrupting the match", (message) => {
  expect(serviceMessage(Error(message), true)).toBe("");
});
it("allows another invitation three seconds after the previous request", () => {
  expect(rematchDelay(undefined, 1000)).toBe(0);
  expect(rematchDelay(1000, 3999)).toBe(1);
  expect(rematchDelay(1000, 4000)).toBe(0);
});
