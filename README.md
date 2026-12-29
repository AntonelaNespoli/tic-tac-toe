# Tic Tac Toe

Tres modos de juego con React, TypeScript, Vite y Sass Modules. El motor es independiente de Firebase. La computadora usa Minimax en su variante Negamax y prefiere el camino más corto a la victoria.

## Inicio rápido

Usá Node.js 22.12 o posterior de la serie 22 y npm. Desde la raíz ejecutá

```sh
npm ci
npm run dev
```

Abrí la dirección que imprime Vite. Computadora y Local funcionan sin configurar servicios. X empieza cada ronda. Reiniciar conserva el marcador y cambiar de modo lo reinicia.

## Dos jugadores en línea

Elegí una de las configuraciones siguientes. Reiniciá Vite después de cambiar el entorno. Para probar en una sola PC usá una ventana normal y otra privada, o dos perfiles diferentes. Dos pestañas del mismo perfil pueden compartir identidad.

1. En el primer perfil elegí **En línea → Crear partida** y copiá el código.
2. En el otro perfil pegalo y elegí **Unirme a la partida**. Solo quien tenga el código y llegue primero puede ocupar O. La invitación vence a los 10 minutos.
3. Jugá por turnos. Los cambios confirmados se sincronizan mediante una escucha de Firestore. Cuando ambos aceptan la revancha empieza la siguiente ronda.
4. **Salir** cierra para ambos. Recargar la misma pestaña intenta recuperar la sesión, aunque puede perderse el marcador. El plazo total es de una hora desde la creación, incluidas revanchas.

### Pruebas aisladas con emuladores

Requiere Java 21 y Firebase CLI instalada (comando firebase). La primera ejecución descarga los emuladores. En .env.local escribí únicamente

```dotenv
VITE_EMULATORS=true
```

En una terminal ejecutá `npm run emulators`. Esperá a que estén listos Auth en 127.0.0.1:19299 y Firestore en 127.0.0.1:18282. En otra terminal ejecutá `npm run dev`. Este modo solo se activa durante desarrollo y usa el proyecto ficticio demo-tictactoe.

### Firebase Cloud en Spark

Usá un proyecto dedicado, sin facturación vinculada. Habilitá Anonymous en Authentication y creá Firestore en modo producción. Antes de habilitar partidas remotas, verificá y aplicá las reglas de firestore.rules en el proyecto correcto. Sin reglas configuradas, mantené los accesos cerrados.

Copiá .env.example como .env.local y completá VITE_PROJECT_ID, VITE_API_KEY y VITE_APP_ID con la configuración web del proyecto. Dejá VITE_EMULATORS en false. Las variables VITE_ son visibles en el navegador. Nunca uses claves privadas o cuentas de servicio. Para activar App Check con reCAPTCHA v3, registrá el dominio, completá VITE_APP_CHECK_SITE_KEY con la clave pública y comprobá las métricas antes de exigir tokens en Firestore. Confirmá disponibilidad y cuotas sin facturación.

Las reglas restringen lecturas a participantes y deniegan listados. La entrada por código se realiza sin leer el documento previamente. Las transacciones comprueban el estado esperado y las reglas validan cada transición, incluidas las nueve casillas. Una sesión anónima puede crear partidas. App Check reduce abuso, pero no garantiza que solo el cliente oficial envíe solicitudes. Supervisá cuotas y documentos huérfanos. El vencimiento corta el acceso y la aplicación intenta borrar la partida al salir. No hay borrado programado en Spark. Los documentos abandonados pueden requerir limpieza manual.

## Verificación

- `npm test` ejecuta las pruebas del motor, incluidas todas las secuencias de X frente a la estrategia de la computadora.
- `npm run test:rules` requiere el emulador Firestore anterior. Comprueba permisos, concurrencia, turnos, revancha y vencimiento en un proyecto de prueba.
- `npm run build` valida TypeScript y genera dist. `npm run preview` sirve esa compilación sin emuladores.
