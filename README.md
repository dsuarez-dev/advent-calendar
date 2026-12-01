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
4. Añade a `invitedEmails` de `calendars.local.json` los correos exactos de las cuentas invitadas. En Vercel la lista forma parte de `ADVENT_CALENDARS_JSON`. Si el catálogo contiene más de un calendario, selecciona el de la PoC con `ADVENT_CALENDAR_ID`.
5. Prueba con una cuenta invitada y otra sin invitación. Abre primero una ruta como `/tarjetas/1` para verificar el retorno. Retira un correo de la lista y vuelve al tablero con la misma sesión para comprobar la denegación.

La sesión de la aplicación caduca a los diez minutos desde el inicio de sesión. La navegación no amplía ese plazo. Su cookie cifrada contiene el identificador de la cuenta de Google y el correo verificado, con el cliente de Google y el entorno asociados a la sesión. El cierre de sesión elimina la cookie de este navegador. La sesión de Google se gestiona por separado. La aplicación comprueba la invitación en cada petición protegida y devuelve un aviso genérico si el correo no figura en el calendario solicitado.

Para dar o retirar acceso, añade o elimina el correo en `invitedEmails`. Si usas `calendars.local.json`, el cambio se aplica en la siguiente petición. Si usas una variable de entorno, actualízala y aplica el cambio reiniciando el servidor local o desplegando de nuevo en Vercel. La siguiente petición al despliegue actualizado comprueba la lista nueva incluso con una sesión vigente.

## Configuración privada del calendario

Usa [calendars.example.json](calendars.example.json) como plantilla. Guarda el catálogo real en `calendars.local.json`, que Git ignora. Para Vercel, el nombre de la variable de servidor para el JSON es `ADVENT_CALENDARS_JSON`. El validador usa esa variable cuando está definida.

La raíz del JSON es una lista de calendarios. Cada uno tiene un `id` estable, un `name` visible, un `year`, una lista `invitedEmails` y exactamente 24 `prizes`. Cada premio incluye `day`, `title` y `description`. El primer incremento admite `link`, `instructions` y `expiresOn` (en formato `AAAA-MM-DD`). El día de apertura se obtiene de `year` y `day` y se aplica a medianoche en `Europe/Madrid`.

```bash
npm run validate:calendars -- calendars.example.json
npm run validate:calendars
npm test
```

El primer comando comprueba el ejemplo. El segundo comprueba la configuración privada disponible en el entorno o en el archivo local.
