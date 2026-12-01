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

Abre [https://localhost:3000](https://localhost:3000). La portada de desarrollo muestra un calendario ficticio con 24 tarjetas. Al pulsar una tarjeta bloqueada, el tablero indica su fecha y hora de apertura. Las tarjetas desbloqueadas llevan a su página de premio, desde la que puedes volver a la tarjeta en el tablero. La demostración usa la plantilla versionada y está disponible en modo desarrollo.

Para verificar la compilación:

```bash
npm run build
```

En producción, Vercel proporciona el certificado TLS y redirige el tráfico HTTP a HTTPS. Las URL de retorno de OAuth que se registren para desarrollo y producción usarán HTTPS. [Cifrado y TLS en Vercel](https://vercel.com/docs/cdn-security/encryption)

## Configuración privada del calendario

Usa [calendars.example.json](calendars.example.json) como plantilla. Guarda el catálogo real en `calendars.local.json`, que Git ignora. Para Vercel, el nombre de la variable de servidor para el JSON es `ADVENT_CALENDARS_JSON`. El validador usa esa variable cuando está definida.

La raíz del JSON es una lista de calendarios. Cada uno tiene un `id` estable, un `name` visible, un `year`, una lista `invitedEmails` y exactamente 24 `prizes`. Cada premio incluye `day`, `title` y `description`. El primer incremento admite `link`, `instructions` y `expiresOn` (en formato `AAAA-MM-DD`). El día de apertura se obtiene de `year` y `day` y se aplica a medianoche en `Europe/Madrid`.

```bash
npm run validate:calendars -- calendars.example.json
npm run validate:calendars
npm test
```

El primer comando comprueba el ejemplo. El segundo comprueba la configuración privada disponible en el entorno o en el archivo local.
