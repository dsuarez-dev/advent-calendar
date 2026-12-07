# Next.js + TypeScript

Proyecto base con Next.js y TypeScript.

## Desarrollo

Requiere Node.js 22.18 o superior para ejecutar las pruebas y el validador. En Vercel se puede usar Node.js 24.

La vista local usa HTTPS. La primera vez, prepara un certificado de confianza para `localhost`. Tras instalar las dependencias, ejecuta el generador de Next.js y deténlo con `Ctrl+C` cuando indique que ha creado el certificado y arrancado por HTTPS. Next.js usa `mkcert` para crear la clave y el certificado en `certificates/` y configurar la confianza local. Cada equipo genera sus propios archivos. [HTTPS durante el desarrollo en Next.js](https://nextjs.org/docs/app/api-reference/cli/next#using-https-during-development)

```bash
npm install
npm exec -- next dev --hostname localhost --experimental-https
```

En los arranques siguientes, usa los certificados ya preparados:

```bash
npm run dev
```

Abre [https://localhost:3000](https://localhost:3000). En desarrollo, si no hay variables `ADVENT_AUTH_*`, la portada muestra la demo con las 24 tarjetas ficticias de la plantilla versionada. Al pulsar una tarjeta bloqueada, el tablero indica su fecha y hora de apertura. Las tarjetas desbloqueadas llevan a su página de premio, desde la que puedes volver a la tarjeta en el tablero.

Para verificar la compilación:

```bash
npm run build
```

En producción, Vercel proporciona el certificado TLS y redirige el tráfico HTTP a HTTPS. Las URL de retorno de OAuth que se registren para desarrollo y producción usarán HTTPS. [Cifrado y TLS en Vercel](https://vercel.com/docs/cdn-security/encryption)

## Inicio de sesión con Google e invitaciones

El botón **Iniciar sesión con Google** abre el selector de cuentas. La aplicación admite cuentas de Gmail y Google Workspace con correo verificado. Una cuenta de Google vinculada a un buzón de un tercero queda fuera porque Google no puede confirmar que siga bajo el control de la misma persona. [Cómo verifica Google los correos](https://developers.google.com/identity/gsi/web/reference/html-reference#credential)

1. En Google Auth Platform, configura la pantalla de consentimiento y crea un cliente OAuth del tipo **Aplicación web**. Si vas a invitar a cuentas Gmail personales, elige una audiencia **Externa**. [Configuración del cliente OAuth de Google](https://developers.google.com/identity/protocols/oauth2/web-server#creatingcred) · [Audiencia de la aplicación](https://support.google.com/cloud/answer/15549945)
2. En **URI de redireccionamiento autorizados**, añade `https://localhost:3000/auth/retorno` para desarrollo. En Vercel usa el origen HTTPS del despliegue seguido de `/auth/retorno`. Guarda ese origen, sin la ruta, en `ADVENT_AUTH_ORIGIN`.
3. Copia [`.env.example`](.env.example) a `.env.local` y rellena `ADVENT_AUTH_CLIENT_ID` y `ADVENT_AUTH_CLIENT_SECRET` con los datos del cliente de Google. Genera `ADVENT_AUTH_SESSION_KEY` con `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`. Usa credenciales y clave de sesión distintas en cada entorno.
4. En la consola de Upstash, crea una base **Redis** con el plan **Free**. En sus credenciales **REST API**, copia la URL y el token con permiso de escritura. Añade `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN` a tu `.env.local` sin sustituir sus variables existentes. Si vas a desplegar en Vercel, configura allí las mismas variables de servidor o conecta la integración de Upstash y comprueba que las ha añadido. Redespliega para aplicar el cambio. [Configuración de Upstash](https://upstash.com/docs/redis/quickstarts/vercel-functions-app-router) · [Integración con Vercel](https://upstash.com/docs/redis/howto/vercelintegration)
5. Añade a `invitedEmails` de `calendars.local.json` los correos exactos de las cuentas invitadas. En Vercel la lista forma parte de `ADVENT_CALENDARS_JSON`. Si el catálogo contiene más de un calendario, selecciona el de la PoC con `ADVENT_CALENDAR_ID`.
6. Reinicia `npm run dev` y abre [el calendario local](https://localhost:3000). Usa la URL exacta registrada en Google.

La sesión de la aplicación caduca a los diez minutos desde el inicio de sesión. La navegación no amplía ese plazo. La cookie cifrada contiene la identidad de Google y un identificador aleatorio de sesión. Redis solo conserva una marca por identificador con la misma caducidad. Al cerrar sesión, el servidor elimina la marca y borra la cookie. La sesión de Google se gestiona por separado.

La aplicación comprueba en cada petición protegida la marca en Redis y la invitación al calendario. Si Redis está inaccesible, el acceso queda bloqueado hasta que se recupere el servicio. Si falla la revocación al cerrar sesión, la app avisa y permite reintentar. Las cookies emitidas antes de activar Redis requieren volver a iniciar sesión.

Para dar o retirar acceso, añade o elimina el correo en `invitedEmails`. Si usas `calendars.local.json`, el cambio se aplica en la siguiente petición. Si usas una variable de entorno, actualízala y aplica el cambio reiniciando el servidor local o desplegando de nuevo en Vercel. La siguiente petición al despliegue actualizado comprueba la lista nueva incluso con una sesión vigente.

### Diagnóstico

Los eventos se muestran en la terminal local y en **Logs** de Vercel. Para investigar producción, filtra por **Production** y reproduce el fallo desde su dominio. Busca `event` y revisa `reason`. [Logs de Vercel](https://vercel.com/docs/logs/runtime)

| Evento | Qué revisar |
|---|---|
| `auth-settings` | `variable` indica el nombre de la primera variable que falta o tiene un formato inválido. |
| `oidc-start` | `origin-mismatch` indica que el dominio abierto difiere de `ADVENT_AUTH_ORIGIN`. |
| `oidc-return` | Comprueba si se perdió la cookie del flujo o si Google rechazó el intercambio del código. |
| `session-write`, `session-check`, `session-revoke` | Nivel `error` indica un fallo de sesión. Si Redis respondió con un error HTTP, `status` contiene su código. |
| `calendar-config`, `calendar-access` | Revisa el catálogo, el calendario seleccionado o la lista de invitados. |
| `calendar-board`, `card-detail` | Identifica si se mostró el tablero o el premio, se intentó abrir una tarjeta bloqueada o faltan datos del premio. |
| `image-missing`, `image-read` | `imageKind` identifica el tipo de imagen. En `image-read`, `reason` indica si falló la configuración de Blob, la petición o la lectura. |
| `request-error` | Identifica la ruta de Next.js que falló al procesar una petición. |

## Configuración privada del calendario

Usa [calendars.example.json](calendars.example.json) como plantilla. Guarda el catálogo real en `calendars.local.json`, que Git ignora. Para Vercel, el nombre de la variable de servidor para el JSON es `ADVENT_CALENDARS_JSON`. El validador usa esa variable cuando está definida.

La raíz del JSON es una lista de calendarios. Cada uno tiene un `id` estable, un `name` visible, un `year`, una lista `invitedEmails` y exactamente 24 `prizes`. Cada premio incluye `day`, `title` y `description`. Puedes añadir `link`, `instructions` e `image`. El día de apertura se obtiene de `year` y `day` y se aplica a medianoche en `Europe/Madrid`. Una vez abierta la tarjeta, el premio sigue disponible para las personas autorizadas. Si un catálogo anterior incluye `expiresOn`, la aplicación ignora ese campo.

```bash
npm run validate:calendars -- calendars.example.json
npm run validate:calendars
npm test
```

El primer comando comprueba el ejemplo. El segundo comprueba la configuración privada disponible en el entorno o en el archivo local.

### Probar dos calendarios

1. Añade a la lista de tu catálogo de pruebas el objeto de [fixtures/calendars.second.example.json](fixtures/calendars.second.example.json). Conserva un `id` distinto por calendario y pon una cuenta de Google diferente en cada lista `invitedEmails`.
2. Pon `ADVENT_ENABLE_TEST_CALENDARS=true` en `.env.local` y reinicia el servidor. En Vercel, configura la variable únicamente en **Preview** y activa la exposición de variables del sistema para que la aplicación pueda leer `VERCEL_ENV`. Si el catálogo tiene varios calendarios, `ADVENT_CALENDAR_ID` selecciona el que se muestra en `/`. [Variables del sistema de Vercel](https://vercel.com/docs/environment-variables/system-environment-variables)
3. Abre `/calendarios/adviento-demo` y `/calendarios/invierno-demo` con las dos cuentas. Comprueba también un enlace directo como `/calendarios/invierno-demo/tarjetas/1`. Una cuenta ajena recibe el mismo aviso al consultar un calendario sin invitación o un identificador inexistente. En producción, las URL por calendario quedan deshabilitadas y la portada sirve el calendario seleccionado.

### Corregir o restaurar un premio

1. Guarda una copia privada del objeto del premio actual, identificado por el `id` del calendario y el `day` del premio. Para una imagen, conserva también el archivo anterior y usa un nombre nuevo para la imagen corregida.
2. Cambia solo ese premio en el catálogo, valida el JSON y revisa el detalle con una cuenta invitada en local o en Preview. Abre el enlace y comprueba su destino, las instrucciones y la imagen. Si el catálogo de Vercel se configura mediante `ADVENT_CALENDARS_JSON`, aplica el cambio al siguiente despliegue. Para validar antes de compilar en Vercel, usa `npm run validate:calendars && npm run build` como comando de compilación con la variable definida.
3. Si la corrección falla, sustituye solo el objeto correspondiente a ese `day` por la copia anterior. Así conservas los cambios hechos desde entonces en los demás premios, el nombre y las invitaciones. Valida de nuevo y comprueba el detalle restaurado.

### Personalizar la portada

Añade `appearance` al calendario que quieras personalizar. Cada campo es opcional. El tema predeterminado es `bosque-navideno` y el tablero incluye una ilustración de invierno si omites `cover`.

```json
{
  "appearance": {
    "theme": "noche-de-invierno",
    "dedication": "Para compartir los pequeños planes de diciembre.",
    "cover": { "file": "portada.webp", "alt": "El refugio de montaña bajo la nieve" }
  }
}
```

Guarda la portada en `covers.local/<id-del-calendario>/portada.webp` para desarrollo o en `covers/<id-del-calendario>/portada.webp` dentro del mismo almacén Blob privado en Vercel. Usa los formatos indicados para las imágenes de premios. La portada personalizada requiere una invitación válida, igual que el tablero.

### Imágenes privadas de los premios

Añade al premio esta propiedad opcional. Usa un nombre que contenga letras minúsculas, números, guiones o guiones bajos, con extensión PNG, JPG, JPEG, WebP, AVIF o GIF en minúsculas. Escribe un texto alternativo que describa la imagen.

```json
{
  "image": { "file": "premio-1.webp", "alt": "Descripción de la imagen del premio" }
}
```

- **En desarrollo**, guarda la imagen en `prizes.local/<id-del-calendario>/premio-1.webp`. Git ignora esa carpeta.
- **En Vercel**, crea un almacén **Blob privado** y sube la imagen con la ruta `prizes/<id-del-calendario>/premio-1.webp`. Configura `ADVENT_PRIVATE_BLOB_URL` con el origen HTTPS del almacén, sin la ruta del archivo, y `BLOB_READ_WRITE_TOKEN` como variable privada del servidor. Usa el nombre exacto de la imagen al subirla. [Vercel Blob privado](https://vercel.com/docs/vercel-blob/private-storage)

Si usas la CLI de Vercel con el proyecto y el almacén vinculados, puedes indicar la ruta exacta al subir el archivo. [Comandos de Vercel Blob](https://vercel.com/docs/cli/blob#pathname)

```bash
vercel blob put ./prizes.local/adviento-demo/premio-1.webp --access private --pathname prizes/adviento-demo/premio-1.webp
```

El navegador solicita la imagen a `/tarjetas/<día>/imagen`. La aplicación comprueba la sesión, la invitación y la fecha de apertura antes de leer el archivo. Si reemplazas un archivo en Vercel, la siguiente consulta lee la versión actual. [Lecturas consistentes de Vercel Blob](https://vercel.com/changelog/vercel-blob-now-supports-consistent-reads-on-private-storage)

El catálogo de ejemplo trae tres imágenes ficticias para los días 2, 12 y 24. En desarrollo, la demo usa los archivos de `fixtures/demo-prizes`. Si copias ese catálogo a `calendars.local.json` conservando su `id`, también podrás verlos al iniciar sesión.

## Verificar el acceso y el tablero

Ejecuta `npm run test:integration` para compilar y probar las rutas protegidas con Redis y Blob simulados y sesiones ficticias. La prueba comprueba las 24 tarjetas, el cambio de nombre, la revocación, las imágenes privadas y la apertura a medianoche al pulsar una tarjeta desde un tablero cargado antes del cambio de día.

Para comprobar Google y Upstash reales en el navegador:

1. Abre `https://localhost:3000/tarjetas/1` en una ventana privada e inicia sesión con una cuenta invitada. Comprueba que vuelves a la tarjeta o a su aviso si aún está bloqueada. Repite con una cuenta que pueda autenticarse en Google y cuyo correo no figure en `invitedEmails`. Debe recibir el aviso de acceso denegado.
2. Con la cuenta invitada, cambia solo `name` en `calendars.local.json` y recarga el tablero. Comprueba el nombre nuevo, el mismo orden y que una tarjeta disponible sigue mostrando el mismo premio. Usa Tab y Enter para recorrer las tarjetas y prueba el tablero en una ventana estrecha.
3. Pulsa **Cerrar sesión** y vuelve a abrir la ruta de una tarjeta. Debe pedirte que inicies sesión. Vuelve a entrar, retira temporalmente tu correo de `invitedEmails` y recarga para comprobar que la sesión vigente ya no da acceso. Restaura el correo al terminar. Si la lista se sirve desde `ADVENT_CALENDARS_JSON`, reinicia el servidor o redespliega después de cambiarla.
