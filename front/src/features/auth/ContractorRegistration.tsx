import { useState, type FormEvent } from "react";
import { Brand } from "../../components/Brand";
import { Icon } from "../../components/Icon";
import { apiRequest } from "../../lib/api";

export function ContractorRegistration({ onBack }: { onBack: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [contractorId, setContractorId] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    setLoading(true);
    try {
      await apiRequest("/api/auth/register/contractors", undefined, {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          contractorId: contractorId.trim(),
          password,
        }),
      });
      setSubmitted(true);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "No se pudo enviar la solicitud.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page min-h-screen bg-white lg:grid lg:grid-cols-[1.03fr_.97fr]">
      <section className="login-story relative hidden min-h-screen overflow-hidden px-12 py-10 text-white lg:flex lg:flex-col xl:px-20">
        <div className="absolute inset-0 story-grid opacity-50" />
        <div className="relative z-10">
          <Brand inverse />
        </div>
        <div className="relative z-10 my-auto max-w-xl pb-14 pt-20">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/6 px-3.5 py-2 text-xs font-medium text-slate-200">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Acceso para contratistas
          </div>
          <h1 className="max-w-lg text-5xl font-semibold leading-[1.08] tracking-[-.045em] xl:text-[58px]">
            Solicita tu <span className="text-emerald-300">acceso.</span>
          </h1>
          <p className="mt-6 max-w-md text-base leading-7 text-slate-300">
            Envía tus datos institucionales. El administrador verificará tu
            código de contratista antes de habilitar la cuenta.
          </p>
        </div>
        <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-5 text-[11px] text-slate-400">
          <span>Instituto Departamental de Deportes</span>
          <span>Quindío · Colombia</span>
        </div>
      </section>

      <section className="flex min-h-screen flex-col px-6 py-6 sm:px-10 lg:px-14 xl:px-24">
        <div className="lg:hidden">
          <Brand />
        </div>
        <div className="mx-auto flex w-full max-w-105 flex-1 flex-col justify-center py-12 lg:max-w-97.5">
          {submitted ? (
            <div className="text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                <Icon name="check" size={26} />
              </div>
              <p className="mt-6 text-xs font-bold uppercase tracking-[.18em] text-emerald-700">
                Solicitud enviada
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-.04em] text-slate-900">
                Pendiente de aprobación
              </h2>
              <p className="mt-3 text-sm leading-6 text-slate-500">
                El administrador revisará el código{" "}
                <strong className="font-semibold text-slate-700">
                  {contractorId}
                </strong>
                . Podrás iniciar sesión cuando apruebe la solicitud.
              </p>
              <button className="primary-button mt-7" onClick={onBack}>
                Volver al inicio de sesión <Icon name="arrow" size={17} />
              </button>
            </div>
          ) : (
            <>
              <div className="mb-7">
                <p className="text-xs font-bold uppercase tracking-[.18em] text-emerald-700">
                  Registro
                </p>
                <h2 className="mt-3 text-[32px] font-semibold leading-tight tracking-[-.04em] text-slate-900">
                  Solicita una cuenta
                </h2>
                <p className="mt-3 text-sm leading-6 text-slate-500">
                  Completa los datos asociados a tu contrato. La cuenta se
                  habilita después de la aprobación del administrador.
                </p>
              </div>
              <form onSubmit={submit} className="space-y-4">
                <label className="block">
                  <span className="label">Nombre completo</span>
                  <input
                    className="field"
                    autoComplete="name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Nombre y apellidos"
                    maxLength={191}
                    required
                  />
                </label>
                <label className="block">
                  <span className="label">Correo electrónico</span>
                  <input
                    className="field"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="nombre@correo.com"
                    required
                  />
                </label>
                <label className="block">
                  <span className="label">Código del contratista</span>
                  <input
                    className="field"
                    value={contractorId}
                    onChange={(event) => setContractorId(event.target.value)}
                    placeholder="Ej. 090707"
                    maxLength={64}
                    required
                  />
                </label>
                <label className="block">
                  <span className="label">
                    Contraseña{" "}
                    <span className="font-normal text-slate-400">
                      (mínimo 12 caracteres)
                    </span>
                  </span>
                  <input
                    className="field"
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    minLength={12}
                    maxLength={72}
                    required
                  />
                </label>
                <label className="block">
                  <span className="label">Confirma la contraseña</span>
                  <input
                    className="field"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    minLength={12}
                    maxLength={72}
                    required
                  />
                </label>
                {error && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-5 text-rose-700"
                  >
                    {error}
                  </div>
                )}
                <button
                  className="primary-button w-full"
                  type="submit"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <span className="spinner" /> Enviando solicitud…
                    </>
                  ) : (
                    <>
                      Enviar solicitud <Icon name="arrow" size={17} />
                    </>
                  )}
                </button>
              </form>
              <p className="mt-6 text-center text-xs text-slate-500">
                ¿Ya tienes cuenta?{" "}
                <button
                  type="button"
                  onClick={onBack}
                  className="font-semibold text-emerald-800 underline decoration-emerald-300 underline-offset-4"
                >
                  Volver al inicio de sesión
                </button>
              </p>
            </>
          )}
        </div>
        <footer className="pb-4 text-center text-[11px] text-slate-400">
          © {new Date().getFullYear()} Indeportes Quindío · Sistema de gestión
          de jornada
        </footer>
      </section>
    </main>
  );
}
