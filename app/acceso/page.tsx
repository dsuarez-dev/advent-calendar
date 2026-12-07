import Image from "next/image";
import { redirect } from "next/navigation";
import { returnPath } from "../../lib/auth/destinations.mts";
import { readSession } from "../../lib/auth/session";
import { authSettings } from "../../lib/auth/settings";

export default async function AccessPage({
  searchParams,
}: {
  searchParams: Promise<{ volver?: string | string[]; aviso?: string | string[] }>;
}) {
  const { volver, aviso } = await searchParams;
  const next = returnPath(volver);
  let available = aviso !== "no-disponible";
  let session;
  try {
    authSettings();
    // El destino protegido ya ha informado de un fallo. Evita redirigir de nuevo allí.
    if (available) session = await readSession();
  } catch {
    available = false;
  }
  if (session) redirect(next);

  return (
    <main className="standalone auth-screen">
      <h1>Calendario de Adviento</h1>
      {!available && (
        <p role="status">El acceso no está disponible en este momento. Inténtalo más tarde.</p>
      )}
      {available && aviso === "cancelado" && (
        <p role="status">Se canceló el inicio de sesión. Puedes volver a intentarlo.</p>
      )}
      {available && aviso === "error" && (
        <p role="status">No se pudo completar el inicio de sesión. Vuelve a intentarlo.</p>
      )}
      {aviso === "cierre-error" && (
        <p role="status">No se pudo confirmar el cierre de sesión. Vuelve a intentarlo.</p>
      )}
      {available && (
        <form action={`/auth/iniciar?${new URLSearchParams({ volver: next })}`} method="post">
          <button className="auth-button google-sign-in" type="submit">
            <Image src="/google-g.png" alt="" width={18} height={18} unoptimized />
            Iniciar sesión con Google
          </button>
        </form>
      )}
    </main>
  );
}
