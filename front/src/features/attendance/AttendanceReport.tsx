import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { Icon } from "../../components/Icon";
import { apiRequest, type ApiError } from "../../lib/api";

type AttendanceEvent = {
  id: string;
  contractorId: string;
  eventType: "ENTRY" | "EXIT";
  occurredAt: string;
  method: "QR" | "GPS" | "MANUAL";
  siteId: string | null;
  latitude: number | string | null;
  longitude: number | string | null;
};
type AttendanceResponse = {
  events: AttendanceEvent[];
  total: number;
  page: number;
  limit: number;
};
type Filters = { contractorId: string; from: string; to: string };

const PAGE_SIZE = 100;
const emptyFilters: Filters = { contractorId: "", from: "", to: "" };

function getQuery(filters: Filters, page?: number) {
  const query = new URLSearchParams();
  if (filters.contractorId.trim())
    query.set("contractorId", filters.contractorId.trim());
  if (filters.from)
    query.set("from", new Date(`${filters.from}T00:00:00-05:00`).toISOString());
  if (filters.to)
    query.set("to", new Date(`${filters.to}T23:59:59.999-05:00`).toISOString());
  if (page !== undefined) {
    query.set("page", String(page));
    query.set("limit", String(PAGE_SIZE));
  }
  return query.toString();
}

function dateTime(value: string) {
  return new Date(value).toLocaleString("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function csvCell(value: string | number | null) {
  const text = value === null ? "" : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

function downloadCsv(events: AttendanceEvent[]) {
  const headers = [
    "Fecha y hora (Colombia)",
    "Código del contratista",
    "Marcación",
    "Método",
    "Sede",
    "Latitud",
    "Longitud",
  ];
  const rows = events.map((event) => [
    dateTime(event.occurredAt),
    event.contractorId,
    event.eventType === "ENTRY" ? "Entrada" : "Salida",
    event.method,
    event.siteId,
    event.latitude === null ? null : Number(event.latitude).toFixed(7),
    event.longitude === null ? null : Number(event.longitude).toFixed(7),
  ]);
  const content = [headers, ...rows]
    .map((row) => row.map(csvCell).join(";"))
    .join("\r\n");
  const file = new Blob([`\uFEFF${content}`], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = `informe-asistencia-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function AttendanceReport({
  token,
  onUnauthorized,
}: {
  token: string;
  onUnauthorized: () => void;
}) {
  const [draft, setDraft] = useState<Filters>(emptyFilters);
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<AttendanceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const pageCount = Math.max(1, Math.ceil((result?.total ?? 0) / PAGE_SIZE));
  const query = useMemo(() => getQuery(filters, page), [filters, page]);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiRequest<AttendanceResponse>(
        `/api/attendance/events?${query}`,
        token,
      );
      setResult(response);
    } catch (cause) {
      if ((cause as ApiError).status === 401) onUnauthorized();
      setError(
        cause instanceof Error
          ? cause.message
          : "No se pudo cargar el informe de asistencia.",
      );
      setResult(null);
    } finally {
      setLoading(false);
    }
  }, [onUnauthorized, query, token]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.from && draft.to && draft.from > draft.to) {
      setError("La fecha inicial no puede ser posterior a la fecha final.");
      return;
    }
    setPage(1);
    setFilters({ ...draft, contractorId: draft.contractorId.trim() });
  }

  function clearFilters() {
    setDraft(emptyFilters);
    setFilters(emptyFilters);
    setPage(1);
    setError("");
  }

  async function exportFilteredReport() {
    setExporting(true);
    setError("");
    try {
      const allEvents: AttendanceEvent[] = [];
      let currentPage = 1;
      let total = 0;
      do {
        const exportQuery = getQuery(filters, currentPage);
        const response = await apiRequest<AttendanceResponse>(
          `/api/attendance/events?${exportQuery}`,
          token,
        );
        allEvents.push(...response.events);
        total = response.total;
        currentPage += 1;
      } while (allEvents.length < total && allEvents.length > 0);
      downloadCsv(allEvents);
    } catch (cause) {
      if ((cause as ApiError).status === 401) onUnauthorized();
      setError(
        cause instanceof Error
          ? cause.message
          : "No se pudo descargar el informe.",
      );
    } finally {
      setExporting(false);
    }
  }

  return (
    <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_3px_16px_rgba(15,23,42,.025)]">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:px-6">
        <div>
          <h2 className="text-[15px] font-semibold text-slate-900">
            Informe de asistencia
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Consulta las entradas y salidas registradas por los contratistas.
          </p>
        </div>
        <button
          className="secondary-button"
          onClick={() => void exportFilteredReport()}
          disabled={exporting || loading || (result?.total ?? 0) === 0}
        >
          {exporting ? (
            "Preparando CSV…"
          ) : (
            <>
              Descargar CSV <Icon name="arrow" size={16} />
            </>
          )}
        </button>
      </div>

      <form
        onSubmit={applyFilters}
        className="grid gap-3 border-b border-slate-100 bg-slate-50/60 p-5 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_auto_auto] lg:items-end lg:px-6"
      >
        <label className="block">
          <span className="label">Código del contratista</span>
          <input
            className="field"
            value={draft.contractorId}
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                contractorId: event.target.value,
              }))
            }
            placeholder="Ej. 090707"
          />
        </label>
        <label className="block">
          <span className="label">Desde</span>
          <input
            className="field"
            type="date"
            value={draft.from}
            onChange={(event) =>
              setDraft((current) => ({ ...current, from: event.target.value }))
            }
          />
        </label>
        <label className="block">
          <span className="label">Hasta</span>
          <input
            className="field"
            type="date"
            value={draft.to}
            onChange={(event) =>
              setDraft((current) => ({ ...current, to: event.target.value }))
            }
          />
        </label>
        <button className="primary-button" type="submit" disabled={loading}>
          <Icon name="grid" size={16} />
          Filtrar
        </button>
        <button
          className="secondary-button"
          type="button"
          onClick={clearFilters}
          disabled={loading}
        >
          Limpiar
        </button>
      </form>

      {error && (
        <div
          role="alert"
          className="m-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      )}
      {loading ? (
        <div className="space-y-3 p-6">
          <div className="skeleton h-10" />
          <div className="skeleton h-10" />
          <div className="skeleton h-10" />
        </div>
      ) : !result || result.events.length === 0 ? (
        <div className="px-6 py-16 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-50 text-slate-400">
            <Icon name="calendar" size={22} />
          </div>
          <h3 className="mt-4 text-sm font-semibold text-slate-800">
            No hay marcaciones para mostrar
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Cuando los contratistas registren su asistencia, aparecerá aquí.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-212.5 text-left">
            <thead>
              <tr className="bg-slate-50/80 text-[10px] font-bold uppercase tracking-[.11em] text-slate-400">
                <th className="px-6 py-3.5">Fecha y hora</th>
                <th className="px-5 py-3.5">Contratista</th>
                <th className="px-5 py-3.5">Marcación</th>
                <th className="px-5 py-3.5">Método</th>
                <th className="px-5 py-3.5">Ubicación registrada</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {result.events.map((event) => (
                <tr key={event.id} className="transition hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-6 py-4 text-xs text-slate-600">
                    {dateTime(event.occurredAt)}
                  </td>
                  <td className="px-5 py-4">
                    <span className="inline-flex rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700">
                      {event.contractorId}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ${event.eventType === "ENTRY" ? "bg-emerald-50 text-emerald-800" : "bg-sky-50 text-sky-800"}`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${event.eventType === "ENTRY" ? "bg-emerald-500" : "bg-sky-500"}`}
                      />
                      {event.eventType === "ENTRY" ? "Entrada" : "Salida"}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-xs text-slate-600">
                    {event.method}
                  </td>
                  <td className="px-5 py-4 text-xs text-slate-500">
                    {event.latitude === null || event.longitude === null
                      ? "Sin coordenadas"
                      : `${Number(event.latitude).toFixed(5)}, ${Number(event.longitude).toFixed(5)}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex flex-col items-start justify-between gap-3 border-t border-slate-100 px-5 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6">
            <span>
              {result.total} marcación{result.total === 1 ? "" : "es"} · Página{" "}
              {page} de {pageCount}
            </span>
            {pageCount > 1 && (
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
                  onClick={() =>
                    setPage((current) => Math.min(pageCount, current + 1))
                  }
                  disabled={page >= pageCount}
                >
                  Siguiente
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
