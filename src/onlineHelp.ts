export function invitationText(id: string, url: string) {
  const site = new URL(url);
  return `🎮 ¡Te desafío a una partida de Tatetí!\n\nEntrá a ${site.origin}${site.pathname}\nElegí «En línea» y pegá este código:\n${id}\n\n¿Te animás? 😏`;
}

export function serviceMessage(error: unknown, online: boolean) {
  if (!online) return "No tenés conexión a internet. Revisá tu red.";
  const code =
    error instanceof Error && "code" in error
      ? error.code
      : error instanceof Error
        ? error.message
        : "";
  switch (code) {
    case "maintenance":
      return "Estamos haciendo mantenimiento. Volvé más tarde.";
    case "resource-exhausted":
      return "El servicio alcanzó un límite de uso. Probá más tarde.";
    case "limit":
      return "Ya entraste a cinco partidas en diez minutos. Esperá unos minutos.";
    case "auth/too-many-requests":
      return "Demasiados intentos. Esperá unos minutos.";
    case "deadline-exceeded":
      return "El servidor tardó demasiado en responder.";
    case "Stale round":
    case "Stale move":
    case "Incomplete round":
    case "Invitation expired":
    case "aborted":
    case "failed-precondition":
    case "permission-denied":
    case "not-found":
    case "Unavailable":
      return "";
    default:
      return "No pudimos conectar con el servicio de partidas.";
  }
}
export async function bounded<T>(task: Promise<T>) {
  let timer: number | undefined;
  try {
    return await Promise.race([
      task,
      new Promise<never>((_, reject) => {
        timer = window.setTimeout(
          () => reject(Error("deadline-exceeded")),
          15000,
        );
      }),
    ]);
  } finally {
    window.clearTimeout(timer);
  }
}

export function rematchDelay(inviteAt: number | undefined, now: number) {
  return inviteAt === undefined
    ? 0
    : Math.min(3000, Math.max(0, Math.ceil(inviteAt + 3000 - now)));
}

// A denied game listener may arrive before the maintenance snapshot.
export async function listenerMessage(
  error: unknown,
  online: boolean,
  isPaused: () => Promise<boolean>,
) {
  if (!error) return "";
  if (
    !online ||
    !(
      error instanceof Error &&
      "code" in error &&
      error.code === "permission-denied"
    )
  )
    return serviceMessage(error, online);
  try {
    return (await isPaused()) ? serviceMessage(Error("maintenance"), true) : "";
  } catch (cause) {
    // Keep the saved room until we can confirm the service is enabled.
    return (
      serviceMessage(cause, true) ||
      "No pudimos verificar el estado del servicio."
    );
  }
}
