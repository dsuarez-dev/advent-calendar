import Image from "next/image";
import { returnPath } from "../../lib/auth/destinations.mts";
import { readSessionCookie } from "../../lib/auth/session";
import { authSettings } from "../../lib/auth/settings";
import { SignOut } from "./sign-out";

export default async function AccessPage({
  searchParams,
}: {
  searchParams: Promise<{ volver?: string | string[]; aviso?: string | string[] }>;
}) {
  const { volver, aviso } = await searchParams;
  const next = returnPath(volver);
  let available = true;
  try {
    authSettings();
  } catch {
    available = false;
  }
  const session = available ? await readSessionCookie() : undefined;

  return (
    <main className="standalone auth-screen">
      <h1>Calendario de Adviento</h1>
      <p>Usa la cuenta de Google cuyo correo figura en la invitación.</p>
      {(!available || aviso === "no-disponible") && (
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
      {session && <SignOut />}
    </main>
  );
}
