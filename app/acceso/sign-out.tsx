import { signOut } from "./actions";

export function SignOut() {
  return (
    <form action={signOut}>
      <button className="auth-button auth-button-secondary" type="submit">Cerrar sesión</button>
    </form>
  );
}
