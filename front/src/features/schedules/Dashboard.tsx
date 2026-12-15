import { useCallback, useEffect, useMemo, useState } from "react";
import { Brand } from "../../components/Brand";
import { Icon } from "../../components/Icon";
import { MetricCard } from "../../components/MetricCard";
import { apiRequest, type ApiError } from "../../lib/api";
import { AttendanceCheckIn } from "../attendance/AttendanceCheckIn";
import { AttendanceReport } from "../attendance/AttendanceReport";
import { ContractorRequests } from "../users/ContractorRequests";
import { ProfileSettings } from "../users/ProfileSettings";
import { UsersDirectory } from "../users/UsersDirectory";
import type { Session, User } from "../../types/auth";
import type { Schedule, ScheduleResponse } from "../../types/schedule";
import { dayNames } from "./scheduleConstants";
import { ScheduleForm } from "./ScheduleForm";

export function Dashboard({
  session,
  onLogout,
  onUserUpdated,
  attendanceQrToken,
  onAttendanceQrHandled,
}: {
  session: Session;
  onLogout: () => void;
  onUserUpdated: (user: User) => void;
  attendanceQrToken?: string | null;
  onAttendanceQrHandled?: () => void;
}) {
  const isAdmin = session.user.role === "ADMIN";
  const [activeView, setActiveView] = useState<
    "overview" | "schedules" | "attendance" | "requests" | "users" | "profile"
  >("overview");
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [changingScheduleId, setChangingScheduleId] = useState("");

  const loadSchedules = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (isAdmin) {
        const firstPage = await apiRequest<ScheduleResponse>(
          "/api/schedules?page=1&limit=100",
          session.accessToken,
        );
        const allSchedules = [...firstPage.schedules];
        const totalPages = Math.ceil(firstPage.total / firstPage.limit);
        for (let firstPageNumber = 2; firstPageNumber <= totalPages; firstPageNumber += 5) {
          const lastPageNumber = Math.min(firstPageNumber + 4, totalPages);
          const pages = await Promise.all(
            Array.from(
              { length: lastPageNumber - firstPageNumber + 1 },
              (_, index) => firstPageNumber + index,
            ).map((page) =>
              apiRequest<ScheduleResponse>(
                `/api/schedules?page=${page}&limit=100`,
                session.accessToken,
              ),
            ),
          );
          allSchedules.push(...pages.flatMap((result) => result.schedules));
        }
        setSchedules(allSchedules);
        setTotal(firstPage.total);
      } else {
        const result = await apiRequest<{ data: Schedule[] }>(
          "/api/schedules/me",
          session.accessToken,
        );
        setSchedules(result.data);
        setTotal(result.data.length);
      }
    } catch (cause) {
      if ((cause as ApiError).status === 401) onLogout();
      setError(
        cause instanceof Error
          ? cause.message
          : "No se pudieron cargar los horarios.",
      );
    } finally {
      setLoading(false);
    }
  }, [isAdmin, onLogout, session.accessToken]);

  async function setScheduleActive(schedule: Schedule, activate: boolean) {
    const action = activate ? "reactivar" : "desactivar";
    const confirmed = window.confirm(
      activate
        ? `¿Reactivar el horario de ${schedule.contractorId} para ${dayNames[schedule.dayOfWeek] ?? schedule.dayOfWeek}? Volverá a mostrarse al contratista según su vigencia.`
        : `¿Desactivar el horario de ${schedule.contractorId} para ${dayNames[schedule.dayOfWeek] ?? schedule.dayOfWeek}? Dejará de estar vigente, pero el registro se conservará.`,
    );
    if (!confirmed) return;

    setError("");
    setChangingScheduleId(schedule.id);
    try {
      const url = `/api/schedules/${encodeURIComponent(schedule.id)}`;
      if (activate) {
        await apiRequest(url, session.accessToken, {
          method: "PATCH",
          body: JSON.stringify({ isActive: true }),
        });
      } else {
        await apiRequest(url, session.accessToken, { method: "DELETE" });
      }
      await loadSchedules();
    } catch (cause) {
      if ((cause as ApiError).status === 401) onLogout();
      setError(
        cause instanceof Error
          ? cause.message
          : `No se pudo ${action} el horario.`,
      );
    } finally {
      setChangingScheduleId("");
    }
  }

  useEffect(() => {
    void loadSchedules();
  }, [loadSchedules]);

  const activeCount = useMemo(
    () => schedules.filter((schedule) => schedule.isActive).length,
    [schedules],
  );
  const dayCount = useMemo(
    () =>
      new Set(
        schedules
          .filter((schedule) => schedule.isActive)
          .map((schedule) => schedule.dayOfWeek),
      ).size,
    [schedules],
  );
  const activeSchedules = schedules.filter((schedule) => schedule.isActive);
  const inactiveSchedules = schedules.filter((schedule) => !schedule.isActive);
  const title = {
    overview: isAdmin ? "Panel de control" : "Mi jornada",
    schedules: isAdmin ? "Horarios" : "Mi horario",
    attendance: "Asistencia",
    requests: "Solicitudes",
    users: "Usuarios",
    profile: "Mi perfil",
  }[activeView];
  const description = {
    overview: isAdmin
      ? "Organiza y consulta la programación semanal de los contratistas."
      : "Consulta tus horarios asignados y planifica tu semana.",
    schedules: isAdmin
      ? "Organiza y consulta la programación semanal de los contratistas."
      : "Consulta tus horarios asignados y planifica tu semana.",
    attendance: "Consulta y descarga las marcaciones de entrada y salida.",
    requests: "Revisa y aprueba solicitudes de acceso de contratistas.",
    users: "Consulta los perfiles, roles y estado de las cuentas registradas.",
    profile: "Actualiza tu nombre, correo electrónico y contraseña.",
  }[activeView];

  const renderScheduleRow = (schedule: Schedule) => {
    const activating = !schedule.isActive;
    const isChanging = changingScheduleId === schedule.id;
    return (
      <tr
        key={schedule.id}
        className="transition hover:bg-slate-50/70"
      >
        <td className="px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-[11px] font-bold text-slate-600">
              {schedule.contractorId.slice(-2)}
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-800">
                {schedule.contractorId}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-400">
                ID de contratista
              </p>
            </div>
          </div>
        </td>
        <td className="px-5 py-4 text-sm font-medium text-slate-700">
          {dayNames[schedule.dayOfWeek] ?? schedule.dayOfWeek}
        </td>
        <td className="px-5 py-4">
          <span className="inline-flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700">
            <Icon name="clock" size={14} className="text-slate-400" />
            {schedule.startTime} — {schedule.endTime}
          </span>
        </td>
        <td className="px-5 py-4 text-xs text-slate-600">
          <span>{schedule.validFrom}</span>
          <span className="mx-1.5 text-slate-300">→</span>
          <span>{schedule.validUntil ?? "Sin fecha de fin"}</span>
        </td>
        <td className="px-5 py-4">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ${schedule.isActive ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-500"}`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${schedule.isActive ? "bg-emerald-500" : "bg-slate-400"}`}
            />
            {schedule.isActive ? "Activo" : "Inactivo"}
          </span>
        </td>
        {isAdmin && (
          <td className="px-5 py-4 text-right">
            <button
              className={
                activating
                  ? "secondary-button text-emerald-700 hover:text-emerald-800"
                  : "secondary-button text-rose-700 hover:text-rose-800"
              }
              onClick={() => void setScheduleActive(schedule, activating)}
              disabled={Boolean(changingScheduleId)}
              aria-label={`${activating ? "Reactivar" : "Desactivar"} horario de ${schedule.contractorId}`}
            >
              <Icon name={activating ? "check" : "trash"} size={15} />
              {isChanging
                ? activating
                  ? "Reactivando…"
                  : "Desactivando…"
                : activating
                  ? "Reactivar"
                  : "Desactivar"}
            </button>
          </td>
        )}
      </tr>
    );
  };

  return (
    <div className="min-h-screen bg-[#f5f7f6] text-slate-900">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-63.5 flex-col border-r border-slate-200/80 bg-white px-5 py-6 lg:flex">
        <Brand />
        <div className="mt-10 px-3">
          <p className="text-[10px] font-bold uppercase tracking-[.16em] text-slate-400">
            Espacio de trabajo
          </p>
        </div>
        <nav className="mt-3 space-y-1">
          <button
            onClick={() => setActiveView("overview")}
            className={`nav-item ${activeView === "overview" ? "nav-active" : ""}`}
          >
            <Icon name="grid" size={18} />
            Resumen
          </button>
          <button
            onClick={() => setActiveView("schedules")}
            className={`nav-item ${activeView === "schedules" ? "nav-active" : ""}`}
          >
            <Icon name="calendar" size={18} />
            {isAdmin ? "Horarios" : "Mi horario"}
            {isAdmin && (
              <span className="ml-auto rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                {total}
              </span>
            )}
          </button>
          {isAdmin && (
            <button
              onClick={() => setActiveView("attendance")}
              className={`nav-item ${activeView === "attendance" ? "nav-active" : ""}`}
            >
              <Icon name="clock" size={18} />
              Asistencia
            </button>
          )}
          <button
            onClick={() => setActiveView("profile")}
            className={`nav-item ${activeView === "profile" ? "nav-active" : ""}`}
          >
            <Icon name="users" size={18} />
            Mi perfil
          </button>
          {isAdmin && (
            <button
              onClick={() => setActiveView("users")}
              className={`nav-item ${activeView === "users" ? "nav-active" : ""}`}
            >
              <Icon name="users" size={18} />
              Usuarios
            </button>
          )}
          {isAdmin && (
            <button
              onClick={() => setActiveView("requests")}
              className={`nav-item ${activeView === "requests" ? "nav-active" : ""}`}
            >
              <Icon name="users" size={18} />
              Solicitudes
            </button>
          )}
        </nav>
        <div className="mt-auto rounded-xl bg-[#f1f7f3] p-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-emerald-700 shadow-sm">
            <Icon name="shield" size={18} />
          </div>
          <p className="mt-3 text-xs font-semibold text-slate-800">
            Acceso protegido
          </p>
          <p className="mt-1 text-[11px] leading-4 text-slate-500">
            Tu sesión está activa y tus datos se consultan de forma segura.
          </p>
        </div>
        <button
          onClick={onLogout}
          className="mt-4 flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-slate-500 transition hover:bg-slate-50 hover:text-slate-900"
        >
          <Icon name="logout" size={18} />
          Cerrar sesión
        </button>
      </aside>

      <div className="lg:pl-63.5">
        <header className="sticky top-0 z-10 flex h-18 items-center justify-between border-b border-slate-200/80 bg-white/90 px-5 backdrop-blur-md sm:px-8 lg:px-10">
          <div className="lg:hidden">
            <Brand />
          </div>
          <div className="hidden text-xs text-slate-400 lg:block">
            Gestión institucional <span className="mx-2 text-slate-300">/</span>
            <span className="font-semibold text-slate-600">{title}</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-slate-800">
                {session.user.name || session.user.email}
              </p>
              <p className="mt-0.5 text-[10px] font-medium text-slate-400">
                {session.user.name
                  ? session.user.email
                  : isAdmin
                    ? "Administrador"
                    : `Contratista${session.user.contractorId ? ` · ${session.user.contractorId}` : ""}`}
              </p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e7f2eb] text-xs font-bold text-emerald-900">
              {(session.user.name || session.user.email)
                .slice(0, 1)
                .toUpperCase()}
            </div>
            <button
              onClick={() => setActiveView("profile")}
              className="ml-1 rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-800 lg:hidden"
              aria-label="Abrir mi perfil"
            >
              <Icon name="users" size={18} />
            </button>
            <button
              onClick={onLogout}
              className="ml-1 rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-800 lg:hidden"
              aria-label="Cerrar sesión"
            >
              <Icon name="logout" size={18} />
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-360 px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.16em] text-emerald-700">
                {isAdmin ? "Administración" : "Espacio del contratista"}
              </p>
              <h1 className="mt-2 text-3xl font-semibold tracking-[-.04em] text-slate-900 sm:text-[34px]">
                {title}
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">
                {description}
              </p>
            </div>
            {isAdmin &&
              activeView !== "attendance" &&
              activeView !== "requests" &&
              activeView !== "users" &&
              activeView !== "profile" && (
                <button
                  className="primary-button self-start sm:self-auto"
                  onClick={() => setShowForm(true)}
                >
                  <Icon name="plus" size={18} />
                  Nuevo horario
                </button>
              )}
          </div>

          {activeView === "profile" ? (
            <ProfileSettings
              session={session}
              onUserUpdated={onUserUpdated}
              onUnauthorized={onLogout}
            />
          ) : isAdmin && activeView === "users" ? (
            <UsersDirectory
              token={session.accessToken}
              onUnauthorized={onLogout}
            />
          ) : isAdmin && activeView === "attendance" ? (
            <AttendanceReport
              token={session.accessToken}
              onUnauthorized={onLogout}
            />
          ) : isAdmin && activeView === "requests" ? (
            <ContractorRequests
              token={session.accessToken}
              onUnauthorized={onLogout}
            />
          ) : (
            <>
              <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <MetricCard
                  icon="calendar"
                  label={isAdmin ? "Horarios registrados" : "Mis horarios"}
                  value={loading ? "—" : String(total)}
                  detail={
                    isAdmin
                      ? "En todos los contratistas"
                      : "Vigentes a la fecha"
                  }
                  accent="green"
                />
                <MetricCard
                  icon="check"
                  label="Horarios activos"
                  value={loading ? "—" : String(activeCount)}
                  detail="Programaciones habilitadas"
                  accent="blue"
                />
                <MetricCard
                  icon="clock"
                  label="Días programados"
                  value={loading ? "—" : String(dayCount)}
                  detail="Días diferentes de la semana"
                  accent="gold"
                />
              </section>

              {!isAdmin && (
                <AttendanceCheckIn
                  session={session}
                  attendanceQrToken={attendanceQrToken}
                  onQrHandled={onAttendanceQrHandled}
                />
              )}

              <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_3px_16px_rgba(15,23,42,.025)]">
                <div className="flex flex-col justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:px-6">
                  <div>
                    <h2 className="text-[15px] font-semibold text-slate-900">
                      {isAdmin
                        ? "Programación semanal"
                        : "Tus próximos horarios"}
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      {isAdmin
                        ? "Horarios creados y su vigencia"
                        : "Horario semanal vigente asociado a tu cuenta"}
                    </p>
                  </div>
                  <button
                    className="secondary-button text-xs"
                    onClick={() => void loadSchedules()}
                    disabled={loading}
                  >
                    <span className={loading ? "animate-spin" : ""}>↻</span>{" "}
                    Actualizar
                  </button>
                </div>
                {error ? (
                  <div className="m-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    {error}
                  </div>
                ) : loading ? (
                  <div className="space-y-3 p-6">
                    <div className="skeleton h-10" />
                    <div className="skeleton h-10" />
                    <div className="skeleton h-10" />
                  </div>
                ) : schedules.length === 0 ? (
                  <div className="px-6 py-16 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-50 text-slate-400">
                      <Icon name="calendar" size={22} />
                    </div>
                    <h3 className="mt-4 text-sm font-semibold text-slate-800">
                      Aún no hay horarios
                    </h3>
                    <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-slate-500">
                      {isAdmin
                        ? "Crea el primer horario para empezar a organizar las jornadas."
                        : "Cuando el administrador te asigne un horario, aparecerá en esta sección."}
                    </p>
                    {isAdmin && (
                      <button
                        className="primary-button mt-5"
                        onClick={() => setShowForm(true)}
                      >
                        <Icon name="plus" size={17} />
                        Crear horario
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-190 text-left">
                      <thead>
                        <tr className="bg-slate-50/80 text-[10px] font-bold uppercase tracking-[.11em] text-slate-400">
                          <th className="px-6 py-3.5">Contratista</th>
                          <th className="px-5 py-3.5">Día</th>
                          <th className="px-5 py-3.5">Jornada</th>
                          <th className="px-5 py-3.5">Vigencia</th>
                          <th className="px-5 py-3.5">Estado</th>
                          {isAdmin && (
                            <th className="px-5 py-3.5 text-right">Acciones</th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {isAdmin ? (
                          <>
                            <tr className="bg-emerald-50/60">
                              <td
                                colSpan={6}
                                className="px-6 py-3 text-xs font-bold text-emerald-900"
                              >
                                Horarios activos · {activeSchedules.length}
                              </td>
                            </tr>
                            {activeSchedules.length > 0 ? (
                              activeSchedules.map(renderScheduleRow)
                            ) : (
                              <tr>
                                <td colSpan={6} className="px-6 py-5 text-xs text-slate-400">
                                  No hay horarios activos.
                                </td>
                              </tr>
                            )}
                            <tr className="bg-slate-50">
                              <td
                                colSpan={6}
                                className="px-6 py-3 text-xs font-bold text-slate-700"
                              >
                                Horarios inactivos · {inactiveSchedules.length}
                              </td>
                            </tr>
                            {inactiveSchedules.length > 0 ? (
                              inactiveSchedules.map(renderScheduleRow)
                            ) : (
                              <tr>
                                <td colSpan={6} className="px-6 py-5 text-xs text-slate-400">
                                  No hay horarios inactivos.
                                </td>
                              </tr>
                            )}
                          </>
                        ) : (
                          schedules.map(renderScheduleRow)
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
                {!loading && schedules.length > 0 && (
                  <div className="flex items-center justify-between border-t border-slate-100 px-6 py-3.5 text-[11px] text-slate-400">
                    <span>
                      Mostrando {schedules.length} de {total} horario
                      {schedules.length === 1 ? "" : "s"}
                    </span>
                    <span>Zona horaria: Colombia</span>
                  </div>
                )}
              </section>
              <footer className="mt-8 flex flex-col justify-between gap-1 text-[10px] text-slate-400 sm:flex-row">
                <span>Indeportes Quindío · Gestión de jornada</span>
                <span>Los horarios se muestran según su vigencia.</span>
              </footer>
            </>
          )}
        </main>
      </div>
      {showForm && (
        <ScheduleForm
          token={session.accessToken}
          onClose={() => setShowForm(false)}
          onSaved={loadSchedules}
        />
      )}
    </div>
  );
}
