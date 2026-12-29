import {
  initializeTestEnvironment,
  assertFails,
} from "@firebase/rules-unit-testing";
import {
  doc,
  setDoc,
  updateDoc,
  getDoc,
  getDocs,
  collection,
  serverTimestamp,
  deleteDoc,
  setLogLevel,
} from "firebase/firestore";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
setLogLevel("silent");
const env = await initializeTestEnvironment({
  projectId: "demo-tictactoe",
  firestore: {
    host: "127.0.0.1",
    port: 18282,
    rules: readFileSync("firestore.rules", "utf8"),
  },
});
try {
  const id = randomBytes(16).toString("base64url");
  const game = (ctx) => doc(ctx.firestore(), "games", id);
  const [x, y, z] = ["x", "y", "z"].map((uid) =>
    game(env.authenticatedContext(uid)),
  );
  const empty = Array(9).fill(0);
  const init = {
    xUid: "x",
    oUid: null,
    round: 1,
    board: empty,
    invitedBy: null,
    declinedBy: null,
    closedBy: null,
    createdAt: serverTimestamp(),
  };
  await assertFails(setDoc(game(env.unauthenticatedContext()), init));
  await assertFails(setDoc(x, { ...init, extra: 1 }));
  await setDoc(x, init);
  await assertFails(getDoc(y));
  await assertFails(getDocs(collection(x.firestore, "games")));
  await assertFails(updateDoc(x, { oUid: "x" }));
  const results = await Promise.allSettled([
    updateDoc(y, { oUid: "y" }),
    updateDoc(z, { oUid: "z" }),
  ]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  const [o, other] = results[0].status === "fulfilled" ? [y, z] : [z, y];
  await assertFails(getDoc(other));
  await assertFails(deleteDoc(other));
  await assertFails(updateDoc(x, { xUid: "z" }));
  await assertFails(updateDoc(x, { extra: 1 }));
  await assertFails(updateDoc(o, { board: [1, ...empty.slice(1)] }));
  await assertFails(updateDoc(x, { board: [1, 1, ...empty.slice(2)] }));
  await assertFails(updateDoc(x, { board: [2, ...empty.slice(1)] }));
  const board = [...empty];
  for (const i of [0, 3, 1, 4, 2]) {
    board[i] = i < 3 ? 1 : 2;
    await updateDoc(i < 3 ? x : o, { board });
  }
  await assertFails(updateDoc(o, { board: board.with(5, 2) }));
  const reset = { round: 2, board: empty, invitedBy: null, declinedBy: null };
  await assertFails(updateDoc(x, reset));
  await assertFails(updateDoc(x, { invitedBy: "stranger" }));
  await updateDoc(x, { invitedBy: "x" });
  await assertFails(updateDoc(x, reset));
  await assertFails(updateDoc(x, { invitedBy: null, declinedBy: "x" }));
  const rival = (await getDoc(x)).data().oUid;
  await updateDoc(o, { invitedBy: null, declinedBy: rival });
  await assertFails(updateDoc(o, reset));
  await updateDoc(o, { invitedBy: rival, declinedBy: null });
  await updateDoc(x, reset);
  await assertFails(updateDoc(x, { board: empty.with(0, 1) }));
  await updateDoc(o, { board: empty.with(0, 2) });
  await assertFails(updateDoc(o, { invitedBy: rival }));
  await assertFails(updateDoc(x, { closedBy: rival }));
  await assertFails(deleteDoc(x));
  await updateDoc(x, { closedBy: "x" });
  await assertFails(updateDoc(x, { board: empty.with(0, 2).with(1, 1) }));
  await assertFails(deleteDoc(x));
  assert.equal((await getDoc(o)).data().closedBy, "x");
  await deleteDoc(o);
  await setDoc(x, init);
  await env.withSecurityRulesDisabled((ctx) =>
    updateDoc(game(ctx), { createdAt: new Date(0) }),
  );
  await assertFails(getDoc(x));
  await assertFails(updateDoc(x, { board: empty.with(1, 1) }));
  await deleteDoc(x);
  console.log("Firestore rules passed");
} finally {
  await env.cleanup();
}
