import {
  initializeTestEnvironment,
  assertFails,
} from "@firebase/rules-unit-testing";
import {
  doc,
  writeBatch,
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
  projectId: "demo-tictactoe-rules",
  firestore: {
    host: "127.0.0.1",
    port: 18282,
    rules: readFileSync("firestore.rules", "utf8"),
  },
});
try {
  await env.clearFirestore();
  const guide = doc(env.unauthenticatedContext().firestore(), "guides/tati");
  await getDoc(guide);
  await assertFails(setDoc(guide, { play: "changed" }));
  await assertFails(getDocs(collection(guide.firestore, "guides")));
  const id = randomBytes(16).toString("base64url");
  const game = (ctx) => doc(ctx.firestore(), "games", id);
  const [x, y, z] = ["x", "y", "z"].map((uid) =>
    game(env.authenticatedContext(uid)),
  );
  const empty = Array(9).fill(0);
  const init = {
    updatedAt: serverTimestamp(),
    xMove: null,
    oMove: null,
    inviteAt: null,
    xUid: "x",
    oUid: null,
    round: 1,
    board: empty,
    invitedBy: null,
    declinedBy: null,
    closedBy: null,
    createdAt: serverTimestamp(),
  };
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const enter = async (ref, uid, body = { oUid: uid }, create = false) => {
    const slot = doc(ref.firestore, "players", uid);
    const old = (await getDoc(slot)).data();
    const batch = writeBatch(ref.firestore);
    batch.set(slot, {
      game: ref.id,
      at: serverTimestamp(),
      history: old ? [...old.history, old.at].slice(-4) : [],
    });
    if (create) batch.set(ref, body);
    else batch.update(ref, { ...body, updatedAt: serverTimestamp() });
    await batch.commit();
  };
  const change = (ref, data) =>
    updateDoc(ref, {
      ...data,
      updatedAt: serverTimestamp(),
      ...(data.board && !data.round
        ? { [ref === x ? "xMove" : "oMove"]: serverTimestamp() }
        : {}),
      ...(data.invitedBy ? { inviteAt: serverTimestamp() } : {}),
    });
  const toggle = (enabled) =>
    env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "config/online"), { enabled }),
    );
  await assertFails(
    setDoc(doc(x.firestore, "config/online"), { enabled: true }),
  );
  await assertFails(setDoc(x, init));
  await toggle(false);
  await assertFails(enter(x, "x", init, true));
  await toggle(true);
  await assertFails(setDoc(game(env.unauthenticatedContext()), init));
  await assertFails(enter(x, "x", { ...init, extra: 1 }, true));
  await enter(x, "x", init, true);
  await assertFails(
    enter(doc(x.firestore, "games", "a".repeat(22)), "x", init, true),
  );
  await assertFails(getDoc(y));
  await assertFails(getDocs(collection(x.firestore, "games")));
  await assertFails(updateDoc(x, { oUid: "x" }));
  const results = await Promise.allSettled([enter(y, "y"), enter(z, "z")]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  const [o, other] = results[0].status === "fulfilled" ? [y, z] : [z, y];
  await assertFails(getDoc(other));
  await assertFails(deleteDoc(other));
  await assertFails(change(x, { xUid: "z" }));
  await assertFails(change(x, { extra: 1 }));
  await assertFails(change(o, { board: [1, ...empty.slice(1)] }));
  await assertFails(change(x, { board: [1, 1, ...empty.slice(2)] }));
  await assertFails(change(x, { board: [2, ...empty.slice(1)] }));
  const board = [...empty];
  for (const i of [0, 3, 1, 4, 2]) {
    await wait(300);
    board[i] = i < 3 ? 1 : 2;
    await change(i < 3 ? x : o, { board });
  }
  await assertFails(change(o, { board: board.with(5, 2) }));
  const reset = { round: 2, board: empty, invitedBy: null, declinedBy: null };
  await assertFails(change(x, reset));
  await assertFails(change(x, { invitedBy: "stranger" }));
  await change(x, { invitedBy: "x" });
  await assertFails(change(x, reset));
  await assertFails(change(x, { invitedBy: null, declinedBy: "x" }));
  const rival = (await getDoc(x)).data().oUid;
  await change(o, { invitedBy: null, declinedBy: rival });
  await assertFails(change(o, reset));
  await assertFails(change(o, { invitedBy: rival, declinedBy: null }));
  await wait(3100);
  await change(o, { invitedBy: rival, declinedBy: null });
  await change(x, reset);
  await assertFails(change(x, { board: empty.with(0, 1) }));
  await change(o, { board: empty.with(0, 2) });
  await assertFails(change(o, { invitedBy: rival }));
  await assertFails(change(x, { closedBy: rival }));
  await assertFails(deleteDoc(x));
  await change(x, { closedBy: "x" });
  await assertFails(change(x, { board: empty.with(0, 2).with(1, 1) }));
  await assertFails(deleteDoc(x));
  assert.equal((await getDoc(o)).data().closedBy, "x");
  await deleteDoc(o);
  await enter(x, "x", init, true);
  await env.withSecurityRulesDisabled((ctx) =>
    updateDoc(game(ctx), { createdAt: new Date(0) }),
  );
  await assertFails(getDoc(x));
  await assertFails(updateDoc(x, { board: empty.with(1, 1) }));
  await deleteDoc(x);
  for (let n = 0; n < 3; n++) {
    await enter(x, "x", init, true);
    await deleteDoc(x);
  }
  await assertFails(enter(x, "x", init, true));
  console.log("Firestore rules passed");
} finally {
  await env.cleanup();
}
