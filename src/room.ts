import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
} from "firebase/app-check";
import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInAnonymously } from "firebase/auth";
import {
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getFirestore,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  getDocFromServer,
  type Timestamp,
} from "firebase/firestore";
import { empty, inspect, move, type Board } from "./game";
const env = import.meta.env;
const emulate = env.DEV && env.VITE_EMULATORS === "true";
const config = emulate
  ? {
      projectId: "demo-tictactoe",
      apiKey: "demo-tictactoe",
      appId: "demo-tictactoe",
    }
  : {
      projectId: env.VITE_PROJECT_ID,
      apiKey: env.VITE_API_KEY,
      appId: env.VITE_APP_ID,
    };
export const configured = !!(config.projectId && config.apiKey && config.appId);
function setup() {
  const app = initializeApp(config);
  if (!emulate && env.VITE_APP_CHECK_SITE_KEY) {
    if (
      import.meta.env.DEV &&
      import.meta.env.VITE_APP_CHECK_DEBUG === "true" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)
    ) {
      Object.assign(self, { FIREBASE_APPCHECK_DEBUG_TOKEN: true });
    }
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(env.VITE_APP_CHECK_SITE_KEY),
      isTokenAutoRefreshEnabled: true,
    });
  }
  const auth = getAuth(app),
    db = getFirestore(app);
  if (emulate) {
    connectAuthEmulator(auth, "http://127.0.0.1:19299", {
      disableWarnings: true,
    });
    connectFirestoreEmulator(db, "127.0.0.1", 18282);
  }
  return { auth, db };
}
let client: ReturnType<typeof setup>;
export type Game = {
  board: Board;
  xUid: string;
  oUid: string | null;
  round: number;
  invitedBy: string | null;
  declinedBy: string | null;
  closedBy: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  inviteAt: Timestamp | null;
};
const reset = () => ({ board: empty(), invitedBy: null, declinedBy: null });
export function invitation() {
  return btoa(
    String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))),
  )
    .slice(0, 22)
    .replaceAll("+", "-")
    .replaceAll("/", "_");
}
async function openRoom(
  id: string,
  operation: "create" | "join" | "resume",
  signal?: AbortSignal,
) {
  if (!configured || !/^[\w-]{22}$/.test(id)) throw Error("Unavailable");
  const { auth, db } = (client ??= setup());
  await auth.authStateReady();
  const uid = (auth.currentUser ?? (await signInAnonymously(auth)).user).uid;
  const ref = doc(db, "games", id);
  const status = doc(db, "config", "online");
  const isPaused = async () =>
    (await getDocFromServer(status)).data()?.enabled === false;
  if (await isPaused()) throw Error("maintenance");
  signal?.throwIfAborted();
  if (operation !== "resume") {
    const slot = doc(db, "players", uid);
    try {
      await runTransaction(db, async (tx) => {
        const old = (await tx.get(slot)).data();
        signal?.throwIfAborted();
        const times: Timestamp[] = old ? [...old.history, old.at] : [];
        if (times.length >= 5 && Date.now() < times[0].toMillis() + 600000)
          throw Error("limit");
        tx.set(slot, {
          game: id,
          at: serverTimestamp(),
          history: times.slice(-4),
        });
        if (operation === "create")
          tx.set(ref, {
            ...reset(),
            closedBy: null,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            xMove: null,
            oMove: null,
            inviteAt: null,
            round: 1,
            xUid: uid,
            oUid: null,
          });
        else tx.update(ref, { oUid: uid, updatedAt: serverTimestamp() });
      });
    } catch (error) {
      if (
        error instanceof Error &&
        "code" in error &&
        error.code === "permission-denied"
      ) {
        const previous = (await getDocFromServer(slot)).data()?.game;
        if (previous) {
          const game = await getDocFromServer(doc(db, "games", previous)).catch(
            () => null,
          );
          if (game?.exists() && !game.data().closedBy)
            throw new ExistingRoom(previous);
        }
      }
      throw error;
    }
  }
  return {
    id,
    uid,
    isPaused,
    maintenance: (pause: () => void) =>
      onSnapshot(
        status,
        (snap) => {
          if (snap.data()?.enabled === false) pause();
        },
        () => {},
      ),
    cleanup: () => deleteDoc(ref),
    leave: () =>
      runTransaction(db, async (tx) => {
        const game = (await tx.get(ref)).data() as Game | undefined;
        if (!game || game.closedBy) return;
        if (!game.oUid) tx.delete(ref);
        else tx.update(ref, { closedBy: uid, updatedAt: serverTimestamp() });
      }),
    watch: (
      receive: (game: Game) => void,
      offline: () => void,
      closed: (error?: unknown) => void,
    ) =>
      onSnapshot(
        ref,
        { includeMetadataChanges: true },
        (snap) => {
          if (snap.metadata.hasPendingWrites) return;
          if (snap.metadata.fromCache) return offline();
          if (!snap.exists()) return closed();
          receive(snap.data() as Game);
        },
        closed,
      ),
    async act(
      expected: Game,
      action: number | "invite" | "accept" | "decline",
    ) {
      const commit = (replyOnly = false) =>
        runTransaction(db, async (tx) => {
          const g = (await tx.get(ref)).data() as Game | undefined;
          if (!g || g.closedBy || g.round !== expected.round || !g.oUid)
            throw Error("Stale round");
          const { finished, turn } = inspect(g.board, g.round);
          if (typeof action === "number") {
            const index = action;
            if (
              finished ||
              g.board[index] !== 0 ||
              g.board.some((v, i) => v !== expected.board[i]) ||
              uid !== (turn === 1 ? g.xUid : g.oUid)
            )
              throw Error("Stale move");
            tx.update(ref, {
              updatedAt: serverTimestamp(),
              [uid === g.xUid ? "xMove" : "oMove"]: serverTimestamp(),
              board: move(g.board, index, g.round),
            });
            return;
          }
          if (!finished) throw Error("Incomplete round");
          if (!g.invitedBy) {
            if (replyOnly || action !== "invite")
              throw Error("Invitation expired");
            tx.update(ref, {
              updatedAt: serverTimestamp(),
              inviteAt: serverTimestamp(),
              invitedBy: uid,
              declinedBy: null,
            });
          } else if (g.invitedBy !== uid) {
            // A simultaneous invitation counts as consent on transaction retry.
            if (action === "decline")
              tx.update(ref, {
                updatedAt: serverTimestamp(),
                invitedBy: null,
                declinedBy: uid,
              });
            else
              tx.update(ref, {
                ...reset(),
                updatedAt: serverTimestamp(),
                round: g.round + 1,
              });
          }
        });
      try {
        await commit();
      } catch (error) {
        // Rules can reject the second invitation before Firestore retries a conflict.
        // Re-read once and only accept a peer invitation in this exact round.
        if (
          action !== "invite" ||
          !(error instanceof Error) ||
          !("code" in error) ||
          error.code !== "permission-denied"
        )
          throw error;
        await commit(true);
      }
    },
  };
}
class ExistingRoom extends Error {}
export async function connect(...args: Parameters<typeof openRoom>) {
  try {
    return await openRoom(...args);
  } catch (e) {
    if (e instanceof ExistingRoom)
      return openRoom(e.message, "resume", args[2]);
    throw e;
  }
}
export type Room = Awaited<ReturnType<typeof connect>>;

export async function readGuide() {
  if (!configured) return;
  const { db } = (client ??= setup());
  return (await getDocFromServer(doc(db, "guides", "tati"))).data();
}
