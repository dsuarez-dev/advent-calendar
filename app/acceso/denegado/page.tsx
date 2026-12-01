import { SignOut } from "../sign-out";

export default function AccessDenied() {
  return (
    <main className="standalone auth-screen">
      <h1>Acceso denegado</h1>
      <p>Esta cuenta no tiene acceso. Si tienes una invitación, inicia sesión con la cuenta de Google correspondiente.</p>
      <SignOut />
    </main>
  );
}
