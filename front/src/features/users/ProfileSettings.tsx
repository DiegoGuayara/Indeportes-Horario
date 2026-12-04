import { useState, type FormEvent } from "react";
import { Icon } from "../../components/Icon";
import { apiRequest, type ApiError } from "../../lib/api";
import type { Session, User } from "../../types/auth";

export function ProfileSettings({
  session,
  onUserUpdated,
  onUnauthorized,
}: {
  session: Session;
  onUserUpdated: (user: User) => void;
  onUnauthorized: () => void;
}) {
  const [name, setName] = useState(session.user.name ?? "");
  const [email, setEmail] = useState(session.user.email);
  const [newEmail, setNewEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const handleError = (cause: unknown, fallback: string) => {
    if ((cause as ApiError).status === 401) onUnauthorized();
    setError(cause instanceof Error ? cause.message : fallback);
  };

  async function saveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setLoading("name");
    try {
      const result = await apiRequest<{ data: Pick<User, "id" | "name" | "email"> }>(
        "/api/auth/users/me/name",
        session.accessToken,
        { method: "PATCH", body: JSON.stringify({ name: name.trim() }) },
      );
      onUserUpdated({ ...session.user, ...result.data });
      setName(result.data.name ?? "");
      setNotice("Tu nombre quedó actualizado.");
    } catch (cause) {
      handleError(cause, "No se pudo actualizar el nombre.");
    } finally {
      setLoading("");
    }
  }

  async function requestEmailChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setLoading("email");
    try {
      const result = await apiRequest<{ message: string }>(
        "/api/auth/users/me/email/request",
        session.accessToken,
        {
          method: "POST",
          body: JSON.stringify({
            email: newEmail.trim(),
            currentPassword: emailPassword,
          }),
        },
      );
      setCodeSent(true);
      setEmailPassword("");
      setNotice(result.message);
    } catch (cause) {
      handleError(cause, "No se pudo solicitar el cambio de correo.");
    } finally {
      setLoading("");
    }
  }

  async function confirmEmailChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setLoading("confirm-email");
    try {
      const result = await apiRequest<{
        data: { email: string };
        message: string;
      }>("/api/auth/users/me/email/confirm", session.accessToken, {
        method: "POST",
        body: JSON.stringify({ code: emailCode.trim() }),
      });
      setEmail(result.data.email);
      setNewEmail("");
      setEmailCode("");
      setCodeSent(false);
      onUserUpdated({ ...session.user, email: result.data.email });
      setNotice(result.message);
    } catch (cause) {
      handleError(cause, "No se pudo confirmar el nuevo correo.");
    } finally {
      setLoading("");
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (newPassword !== confirmPassword) {
      setError("La nueva contraseña y su confirmación no coinciden.");
      return;
    }
    setLoading("password");
    try {
      const result = await apiRequest<{ message: string }>(
        "/api/auth/users/me/password",
        session.accessToken,
        {
          method: "PATCH",
          body: JSON.stringify({ currentPassword, newPassword }),
        },
      );
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setNotice(result.message);
    } catch (cause) {
      handleError(cause, "No se pudo actualizar la contraseña.");
    } finally {
      setLoading("");
    }
  }

  return (
    <section className="mt-8 grid gap-5 xl:grid-cols-2">
      {(error || notice) && (
        <div className="space-y-3 xl:col-span-2">
          {error && (
            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}
          {notice && (
            <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              {notice}
            </div>
          )}
        </div>
      )}

      <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_3px_16px_rgba(15,23,42,.025)] sm:p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <Icon name="users" size={19} />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Nombre</h2>
            <p className="mt-1 text-xs text-slate-500">Actualiza cómo aparece tu cuenta.</p>
          </div>
        </div>
        <form onSubmit={saveName} className="mt-5 space-y-4">
          <label className="block">
            <span className="label">Nombre completo</span>
            <input className="field" autoComplete="name" maxLength={191} required value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <button className="primary-button" type="submit" disabled={Boolean(loading)}>
            {loading === "name" ? "Guardando…" : "Guardar nombre"}
          </button>
        </form>
      </article>

      <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_3px_16px_rgba(15,23,42,.025)] sm:p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
            <Icon name="arrow" size={19} />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Correo electrónico</h2>
            <p className="mt-1 text-xs text-slate-500">Actual: {email}</p>
          </div>
        </div>
        {codeSent ? (
          <form onSubmit={confirmEmailChange} className="mt-5 space-y-4">
            <p className="text-xs leading-5 text-slate-500">Enviamos un código al correo nuevo. Ingrésalo para confirmar el cambio.</p>
            <label className="block">
              <span className="label">Código de confirmación</span>
              <input className="field" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={emailCode} onChange={(event) => setEmailCode(event.target.value.replace(/\D/g, "").slice(0, 6))} />
            </label>
            <div className="flex flex-wrap gap-2">
              <button className="primary-button" type="submit" disabled={Boolean(loading)}>
                {loading === "confirm-email" ? "Confirmando…" : "Confirmar correo"}
              </button>
              <button className="secondary-button" type="button" onClick={() => setCodeSent(false)} disabled={Boolean(loading)}>Cancelar</button>
            </div>
          </form>
        ) : (
          <form onSubmit={requestEmailChange} className="mt-5 space-y-4">
            <label className="block">
              <span className="label">Nuevo correo</span>
              <input className="field" type="email" autoComplete="email" required value={newEmail} onChange={(event) => setNewEmail(event.target.value)} />
            </label>
            <label className="block">
              <span className="label">Contraseña actual</span>
              <input className="field" type="password" autoComplete="current-password" required value={emailPassword} onChange={(event) => setEmailPassword(event.target.value)} />
            </label>
            <button className="primary-button" type="submit" disabled={Boolean(loading)}>
              {loading === "email" ? "Enviando código…" : "Enviar código de confirmación"}
            </button>
          </form>
        )}
      </article>

      <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_3px_16px_rgba(15,23,42,.025)] sm:p-6 xl:col-span-2">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            <Icon name="shield" size={19} />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Contraseña</h2>
            <p className="mt-1 text-xs text-slate-500">Confirma tu contraseña actual para definir una nueva.</p>
          </div>
        </div>
        <form onSubmit={changePassword} className="mt-5 grid gap-4 md:grid-cols-3">
          <label className="block">
            <span className="label">Contraseña actual</span>
            <input className="field" type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
          </label>
          <label className="block">
            <span className="label">Nueva contraseña (mínimo 12 caracteres)</span>
            <input className="field" type="password" autoComplete="new-password" minLength={12} maxLength={72} required value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
          </label>
          <label className="block">
            <span className="label">Confirma la nueva contraseña</span>
            <input className="field" type="password" autoComplete="new-password" minLength={12} maxLength={72} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
          </label>
          <button className="primary-button md:col-span-3 md:justify-self-start" type="submit" disabled={Boolean(loading)}>
            {loading === "password" ? "Actualizando…" : "Actualizar contraseña"}
          </button>
        </form>
      </article>

      <p className="text-xs leading-5 text-slate-500 xl:col-span-2">
        El rol y el código de contrato no se pueden cambiar desde este perfil.
      </p>
    </section>
  );
}
