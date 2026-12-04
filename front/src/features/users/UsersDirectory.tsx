import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Icon } from "../../components/Icon";
import { apiRequest, type ApiError } from "../../lib/api";

type AccountRole = "ADMIN" | "CONTRACTOR" | "GUARD";
type UserProfile = {
  id: string;
  name: string | null;
  email: string;
  role: AccountRole;
  contractorId: string | null;
  isActive: boolean;
  isApproved: boolean;
  createdAt: string;
};
type DirectoryResponse = {
  data: UserProfile[];
  total: number;
  page: number;
  limit: number;
};

const roleLabels: Record<AccountRole, string> = {
  ADMIN: "Administrador",
  CONTRACTOR: "Contratista",
  GUARD: "Vigilante",
};

function accountStatus(user: UserProfile) {
  if (!user.isActive) return { label: "Inactivo", styles: "bg-slate-100 text-slate-600" };
  if (user.role === "CONTRACTOR" && !user.isApproved) {
    return { label: "Pendiente de aprobación", styles: "bg-amber-50 text-amber-800" };
  }
  return { label: "Activo", styles: "bg-emerald-50 text-emerald-800" };
}

function dateLabel(value: string) {
  return new Date(value).toLocaleDateString("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "medium",
  });
}

export function UsersDirectory({
  token,
  onUnauthorized,
}: {
  token: string;
  onUnauthorized: () => void;
}) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [role, setRole] = useState<AccountRole | "">("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [limit, setLimit] = useState(25);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ page: String(page) });
    if (appliedSearch) params.set("search", appliedSearch);
    if (role) params.set("role", role);
    try {
      const result = await apiRequest<DirectoryResponse>(
        `/api/auth/users?${params.toString()}`,
        token,
      );
      setUsers(result.data);
      setTotal(result.total);
      setLimit(result.limit);
    } catch (cause) {
      if ((cause as ApiError).status === 401) onUnauthorized();
      setError(
        cause instanceof Error
          ? cause.message
          : "No se pudieron cargar los perfiles.",
      );
    } finally {
      setLoading(false);
    }
  }, [appliedSearch, onUnauthorized, page, role, token]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setAppliedSearch(search.trim());
  }

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_3px_16px_rgba(15,23,42,.025)]">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-6 lg:flex-row lg:items-end">
        <div>
          <h2 className="text-[15px] font-semibold text-slate-900">
            Directorio de usuarios
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Consulta los perfiles registrados, sus roles y el estado de acceso.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <form onSubmit={submitSearch} className="flex gap-2">
            <label className="sr-only" htmlFor="user-search">
              Buscar por nombre, correo o código
            </label>
            <input
              id="user-search"
              className="field min-w-0 sm:w-72"
              placeholder="Nombre, correo o código"
              value={search}
              maxLength={191}
              onChange={(event) => setSearch(event.target.value)}
            />
            <button className="secondary-button" type="submit" aria-label="Buscar usuarios">
              <Icon name="grid" size={16} />
              Buscar
            </button>
          </form>
          <label className="flex items-center gap-2 text-xs text-slate-500">
            <span>Rol</span>
            <select
              className="field py-2"
              value={role}
              onChange={(event) => {
                setRole(event.target.value as AccountRole | "");
                setPage(1);
              }}
            >
              <option value="">Todos</option>
              <option value="ADMIN">Administradores</option>
              <option value="CONTRACTOR">Contratistas</option>
              <option value="GUARD">Vigilantes</option>
            </select>
          </label>
        </div>
      </div>

      {error && (
        <div role="alert" className="m-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3 p-6">
          <div className="skeleton h-12" />
          <div className="skeleton h-12" />
          <div className="skeleton h-12" />
        </div>
      ) : users.length === 0 ? (
        <div className="px-6 py-16 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-50 text-slate-400">
            <Icon name="users" size={22} />
          </div>
          <h3 className="mt-4 text-sm font-semibold text-slate-800">
            No se encontraron usuarios
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Prueba con otro nombre, correo o código.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-190 text-left">
            <thead>
              <tr className="bg-slate-50/80 text-[10px] font-bold uppercase tracking-[.11em] text-slate-400">
                <th className="px-5 py-3.5 sm:px-6">Perfil</th>
                <th className="px-5 py-3.5">Rol</th>
                <th className="px-5 py-3.5">Código contratista</th>
                <th className="px-5 py-3.5">Estado</th>
                <th className="px-5 py-3.5">Registro</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((user) => {
                const status = accountStatus(user);
                return (
                  <tr key={user.id} className="transition hover:bg-slate-50/70">
                    <td className="px-5 py-4 sm:px-6">
                      <p className="text-sm font-semibold text-slate-800">
                        {user.name || "Sin nombre registrado"}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">{user.email}</p>
                    </td>
                    <td className="px-5 py-4 text-xs font-medium text-slate-700">
                      {roleLabels[user.role]}
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-600">
                      {user.contractorId || "—"}
                    </td>
                    <td className="px-5 py-4">
                      <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${status.styles}`}>
                        {status.label}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-500">
                      {dateLabel(user.createdAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {!loading && total > 0 && (
        <div className="flex flex-col justify-between gap-3 border-t border-slate-100 px-5 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6">
          <span>
            {total} perfil{total === 1 ? "" : "es"} · Página {page} de {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              className="secondary-button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page <= 1}
            >
              Anterior
            </button>
            <button
              className="secondary-button"
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              disabled={page >= totalPages}
            >
              Siguiente
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
