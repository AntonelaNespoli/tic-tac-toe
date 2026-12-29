# Tic Tac Toe · Tatetí

Jugá contra la computadora, compartí el tablero con otra persona o invitá a un rival con un código privado. La interfaz está hecha con React, TypeScript y Sass Modules. Vite carga Firebase al abrir el modo en línea o consultar la guía de Tati.

| Quiero probar | Qué necesito |
| --- | --- |
| Computadora o Local | Node.js y npm |
| Una partida privada sin servicios externos | [Emuladores de Firebase](#pruebas-aisladas-con-emuladores), Java 21 y Firebase CLI |
| Una partida entre dispositivos | [Firebase Cloud](#firebase-cloud-en-spark) con autenticación anónima y Firestore |

## Inicio rápido

Usá Node.js 22.12 o posterior de la serie 22 y npm. Si ya tenés el repositorio, ejecutá los últimos dos comandos desde la raíz.

```sh
git clone https://github.com/AntonelaNespoli/tic-tac-toe.git
cd tic-tac-toe
npm ci
npm run dev
```

Abrí la dirección que imprime Vite, normalmente http://localhost:5173. Computadora y Local funcionan sin configurar servicios. X abre las rondas impares y O las pares en los tres modos. Reiniciar repite la ronda actual. Otra ronda conserva los puntos y alterna el inicio.

## Computadora y Local

Cada dificultad y el modo Local guardan por separado el tablero, la ronda y los puntos en `sessionStorage`. Podés cambiar de modalidad y recargar la misma pestaña sin perder el progreso. Borrar marcador pide confirmación y conserva el tablero. Al cerrar la pestaña termina esa sesión.

Todas las dificultades aprovechan una victoria inmediata.

- **Fácil** elige al azar entre las demás jugadas si no puede ganar.
- **Normal** es el nivel inicial. Bloquea las amenazas inmediatas y puede caer en una doble amenaza.
- **Difícil** usa Minimax con profundidad y elige al azar entre las mejores jugadas equivalentes.

El tablero destaca las tres fichas ganadoras. Las animaciones respetan la preferencia de movimiento reducido del dispositivo.

## Dos jugadores en línea

El título de la pestaña indica de quién es el turno, el resultado y las invitaciones de revancha.

Elegí una de las configuraciones siguientes. Reiniciá Vite después de cambiar el entorno. Para probar en una sola PC usá una ventana normal y otra privada, o dos perfiles diferentes. Dos pestañas del mismo perfil pueden compartir identidad.

1. En el primer perfil elegí **En línea → Crear partida** y usá **Copiar código** o **Copiar invitación**. En **Personalizar invitación** podés editar el mensaje sin quitar el código. El texto se copia al portapapeles, no se envía automáticamente. Para invitar desde otro dispositivo usá la dirección publicada.
2. En el otro perfil pegalo y elegí **Unirme a la partida**. Solo quien tenga el código y llegue primero puede ocupar O. La invitación vence a los 10 minutos.
3. Jugá por turnos. La ficha aparece atenuada hasta la confirmación de Firestore. Si la escritura falla, la ficha se retira y podés volver a intentar. El marcador solo cambia con un resultado confirmado.
4. Al terminar, elegí **¿Jugamos otra?**. Tu rival puede aceptar o rechazar con **Ahora no** o Escape. Si ambos invitan al mismo tiempo, comienza una sola ronda. Las fichas de cada participante se conservan.
5. **Salir** pide confirmación y avisa al rival una vez que Firestore registra el abandono. Perder la conexión o cerrar la pestaña no implica abandonar. Recargar la misma pestaña intenta recuperar la sesión, aunque puede perderse el marcador. La partida vence después de 30 minutos sin actividad o dos horas desde su creación, lo que ocurra primero.

### Pruebas aisladas con emuladores

Requiere Java 21 y Firebase CLI instalada (comando firebase). La primera ejecución descarga los emuladores. En .env.local escribí únicamente

```dotenv
VITE_EMULATORS=true
```

En una terminal ejecutá `npm run emulators`. Esperá a que estén listos Auth en 127.0.0.1:19299 y Firestore en 127.0.0.1:18282. En otra terminal ejecutá `npm run dev`. Este modo solo se activa durante desarrollo y usa el proyecto ficticio demo-tictactoe.

### Tati, guía interactiva

Abrí la mascota para explorar las reglas del juego, Minimax, el desarrollo y la seguridad. La guía marca los temas leídos durante la sesión. Podés minimizarla, volver a una pregunta, reiniciar la guía o cerrarla con Escape. No usa IA ni guarda las preguntas en el servidor.

Al abrirla por primera vez, si hay configuración y no hay caché vigente, consulta un único documento de Firestore, `guides/tati`. Guarda las respuestas válidas en el navegador durante 24 horas. Mientras carga, si falta un campo o si falla la conexión, usa [las respuestas incluidas](src/guide.json). Para comprobar una actualización de inmediato, borrá solo la entrada de almacenamiento local que empieza con `tt:tati:v1:` y recargá.

- Con el emulador iniciado, ejecutá `node scripts/seed-guide.mjs` para cargar o reemplazar el documento de prueba. El script solo escribe en el emulador de localhost.
- En Cloud, desde la consola de Firestore, creá la colección `guides` y el documento `tati`. Copiá los pares de `src/guide.json` como campos individuales de tipo string, de 1 a 800 caracteres. Para ver el formato REST sin escribir datos, ejecutá `node scripts/seed-guide.mjs --print`. La guía es pública. No incluyas datos privados. Los clientes no pueden escribir ni listar la colección.

### Límites y mantenimiento

Firestore valida el tiempo del servidor y la pertenencia a la partida. Crear o unirse requiere actualizar en una misma transacción la partida y el registro privado `players/{uid}`. La regla verifica ambos documentos con `getAfter`. Cada identidad admite una partida activa y cinco ingresos en una ventana móvil de diez minutos. Volver a la sesión o aceptar una revancha no consume un ingreso nuevo. Los registros conservan el último identificador y hasta cinco marcas de tiempo.

Las reglas exigen 500 ms entre movimientos del mismo jugador y tres segundos entre propuestas de revancha de una partida. Cada jugada confirmada renueva el plazo de inactividad. Las identidades anónimas se pueden renovar. Estos controles reducen el abuso, pero no fijan un tope global de consumo. Las lecturas de documentos auxiliares desde las reglas pueden consumir cuota incluso cuando se rechaza la operación.

Para pausar el servicio sin desplegar otra versión, usá una cuenta administradora en la consola de Firestore.

1. En la colección `config`, creá el documento `online` con el campo **booleano** `enabled` en `false`. Sin documento, el modo online está habilitado.
2. Las reglas bloquean el acceso a las partidas y la interfaz escucha el cambio. Comprobá el aviso en dos navegadores. Computadora y Local siguen disponibles. El interruptor requiere que Firestore responda y no corta todo el tráfico.
3. Cambiá `enabled` a `true` y tocá **Reintentar**. Si la pestaña conserva una partida vigente, intenta recuperarla. Los plazos siguen corriendo durante la pausa.

La aplicación limita la espera a 15 segundos y diferencia falta de red, mantenimiento, límites y fallos del servicio. Una espera agotada no cancela una escritura que ya llegó al servidor. Al reconectar, comprobá el tablero confirmado.

### Firebase Cloud en Spark

**Compatibilidad de reglas.** Esta versión necesita el archivo `firestore.rules` de la misma revisión. Las versiones previas no incluyen el registro de ingresos ni los nuevos tiempos de actividad. El workflow de Pages publica solo la web. Coordiná la actualización manual de las reglas con la del cliente. Terminá las sesiones anteriores y probá las reglas en el emulador antes de actualizar el cliente y las reglas en Cloud. Creá partidas nuevas después del cambio.

El documento en `games` identifica al solicitante con `invitedBy`, al jugador que rechazó con `declinedBy` y al que salió con `closedBy`. Tras el cierre no se admiten más jugadas. El rival intenta limpiar el documento al recibir el aviso. Si no vuelve, puede quedar un documento vencido.

Usá un proyecto dedicado, sin facturación vinculada. Habilitá Anonymous en Authentication y creá Firestore en modo producción. Antes de habilitar partidas remotas, verificá y aplicá las reglas de firestore.rules en el proyecto correcto. Sin reglas configuradas, mantené los accesos cerrados.

Copiá .env.example como .env.local y completá VITE_PROJECT_ID, VITE_API_KEY y VITE_APP_ID con la configuración web del proyecto. Dejá VITE_EMULATORS en false. Las variables VITE_ son visibles en el navegador. Nunca uses claves privadas o cuentas de servicio.

#### App Check con Fraud Defense (reCAPTCHA Enterprise)

1. En Google Cloud, seleccioná el mismo proyecto de Firebase y creá una clave web basada en puntuación. Autorizá el dominio de publicación sin protocolo ni ruta. Mantené la validación de dominios activa y reservá la clave de producción para ese entorno.
2. En Firebase → App Check → Apps, elegí tu app web y abrí **Fraud Defense**. Pegá la clave pública de sitio en **Clave de sitio de reCAPTCHA Enterprise**, dejá el TTL en una hora y guardá.
3. Asigná la misma clave pública a `VITE_APP_CHECK_SITE_KEY` antes de compilar. Reiniciá Vite o volvé a generar el build después de cambiarla. El cliente usa `ReCaptchaEnterpriseProvider` con renovación automática de tokens.
4. Probá una partida desde el dominio autorizado. En App Check → APIs, comprobá que Cloud Firestore reciba solicitudes verificadas antes de exigir tokens.

Si la variable queda vacía, la aplicación omite App Check. Una vez que Firestore exija tokens, rechazará esas solicitudes. Para desarrollo local usá los emuladores, que omiten App Check incluso si la clave está configurada.

Consultá la [guía de Firebase](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider) y las [cuotas sin facturación](https://docs.cloud.google.com/recaptcha/docs/billing-information).

#### Probar App Check en localhost con Firebase Cloud

Este modo usa datos y cuota reales. Conservá las tres variables de configuración web en `.env.local`, completá `VITE_APP_CHECK_SITE_KEY` con la clave **pública** registrada en App Check y configurá estas dos opciones en el mismo archivo.

```dotenv
VITE_EMULATORS=false
VITE_APP_CHECK_DEBUG=true
```

1. Reiniciá Vite con `npm run dev -- --port 5173 --strictPort` y abrí `http://localhost:5173`. Si la API key tiene restricciones web, permití ese origen en la clave de desarrollo. Mantené localhost fuera de los dominios de reCAPTCHA de producción.
2. Abrí la consola del navegador con F12, elegí **En línea** y creá una partida. Buscá el mensaje de depuración de App Check. El primer intento puede fallar hasta que registres el token.
3. En Firebase → App Check → Apps → menú ⋮ de la app web → Administrar tokens de depuración, agregá el token que generó ese navegador. Guardá y recargá el juego.
4. Repetí el registro en un segundo perfil de navegador para el invitado. Probá la partida y revisá las solicitudes verificadas de Firestore en App Check → APIs. Esta prueba valida el flujo de depuración. Verificá también el dominio publicado antes de exigir App Check.

El token es privado. Nunca lo pongas en variables de Vite, archivos, capturas o mensajes. Revocalo en Firebase si se filtra o al terminar las pruebas. Para salir del modo de depuración, cambiá `VITE_APP_CHECK_DEBUG` a `false` y reiniciá Vite.

La opción solo se activa con el servidor de desarrollo en localhost, 127.0.0.1 o [::1]. Los emuladores omiten App Check y la compilación de producción usa el proveedor Enterprise cuando se configura la clave de sitio.

#### Seguridad y consumo

Las reglas restringen lecturas a participantes y deniegan listados. La entrada por código se realiza sin leer el documento previamente. Las transacciones comprueban el estado esperado y las reglas validan cada transición, incluidas las nueve casillas. Una sesión anónima puede crear partidas. App Check reduce abuso, pero no garantiza que solo el cliente oficial envíe solicitudes. Supervisá cuotas y documentos huérfanos. El vencimiento corta el acceso y la aplicación intenta limpiar los documentos al confirmar el cierre o vencer el plazo. No hay borrado programado en Spark. Los documentos abandonados pueden requerir limpieza manual.

## Cómo se sincroniza una jugada

1. [El motor](src/game.ts) calcula el turno según la ronda y las casillas ocupadas. La lógica de victoria y empate es compartida por los tres modos.
2. [La vista online](src/Online.tsx) muestra la ficha de inmediato y bloquea el siguiente toque hasta recibir confirmación.
3. [La transacción](src/room.ts) comprueba que la ronda y el tablero sigan vigentes. Las [reglas de Firestore](firestore.rules) validan al jugador, la casilla y el cambio permitido.
4. Una escucha de Firestore actualiza ambos tableros sin recargar. Si la escritura falla, se retira la ficha provisional.

## Verificación

- `npm test` ejecuta las pruebas del motor, incluidas todas las secuencias de X frente a la estrategia de la computadora.
- `npm run test:rules` requiere el emulador Firestore anterior. Limpia el proyecto emulado demo-tictactoe-rules y comprueba permisos, acceso a Tati, concurrencia, límites, mantenimiento, turnos, revancha y vencimiento.
- `npm run build` valida TypeScript y genera dist. `npm run preview` sirve esa compilación sin emuladores.

## Despliegue en GitHub Pages

El [workflow de Pages](.github/workflows/pages.yml) se ejecuta al actualizar `master`. Instala las dependencias con Node 22, ejecuta las pruebas del motor, comprueba la configuración pública y compila TypeScript y Vite. Solo publica el contenido de `dist` si todos los pasos anteriores pasan. Las reglas de Firestore se prueban y publican por separado.

1. En **Settings → Secrets and variables → Actions → Variables**, creá cuatro **Repository variables**. Pegá los valores sin comillas, sin el nombre de la variable y sin espacios.
2. En **Settings → Pages → Build and deployment → Source**, seleccioná **GitHub Actions**. Si restringís el entorno `github-pages`, permití despliegues desde `master`.
3. Verificá que el dominio de Pages esté autorizado en la clave de sitio de Fraud Defense y que la clave de API web permita solicitudes desde ese origen.
4. En **Actions → Deploy Tic Tac Toe to GitHub Pages**, revisá el resultado y abrí la URL de la ejecución. Para aplicar cambios de variables sin editar el código, usá **Run workflow** sobre `master`.

| Variable | Origen |
| --- | --- |
| `VITE_PROJECT_ID` | Firebase, configuración de la app web, `projectId` |
| `VITE_API_KEY` | Firebase, configuración de la app web, `apiKey` |
| `VITE_APP_ID` | Firebase, configuración de la app web, `appId` |
| `VITE_APP_CHECK_SITE_KEY` | Clave pública de sitio de reCAPTCHA Enterprise registrada en App Check |

Vite incorpora estos valores al JavaScript público. El workflow desactiva los emuladores y la depuración. Nunca subas tokens de depuración, claves privadas ni archivos de cuentas de servicio. Pages usa el token temporal de GitHub Actions.
