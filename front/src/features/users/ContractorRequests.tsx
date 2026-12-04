import { useCallback, useEffect, useState } from "react";
import { Icon } from "../../components/Icon";
import { apiRequest, type ApiError } from "../../lib/api";

type ContractorRequest = {
  id: string;
  name: string | null;
  email: string;
  contractorId: string;
  createdAt: string;
};

function submittedAt(value: string) {
  return new Date(value).toLocaleString("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function ContractorRequests({
  token,
  onUnauthorized,
}: {
  token: string;
  onUnauthorized: () => void;
}) {
  const [requests, setRequests] = useState<ContractorRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiRequest<{ data: ContractorRequest[] }>(
        "/api/auth/users/contractors/pending",
        token,
      );
      setRequests(response.data);
    } catch (cause) {
      if ((cause as ApiError).status === 401) onUnauthorized();
      setError(
        cause instanceof Error
          ? cause.message
          : "No se pudieron cargar las solicitudes.",
      );
    } finally {
      setLoading(false);
    }
  }, [onUnauthorized, token]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  async function reviewRequest(
    request: ContractorRequest,
    action: "approve" | "reject",
  ) {
    if (
      action === "reject" &&
      !window.confirm(`¿Rechazar y eliminar la solicitud de ${request.email}?`)
    )
      return;
    setProcessingId(request.id);
    setError("");
    setNotice("");
    try {
      const path =
        action === "approve"
          ? `/api/auth/users/contractors/${encodeURIComponent(request.id)}/approve`
          : `/api/auth/users/contractors/${encodeURIComponent(request.id)}/pending`;
      await apiRequest(path, token, {
        method: action === "approve" ? "PATCH" : "DELETE",
      });
      setRequests((current) =>
        current.filter((item) => item.id !== request.id),
      );
      setNotice(
        action === "approve"
          ? `La cuenta de ${request.email} quedó habilitada.`
          : `La solicitud de ${request.email} fue rechazada.`,
      );
    } catch (cause) {
      if ((cause as ApiError).status === 401) onUnauthorized();
      setError(
        cause instanceof Error
          ? cause.message
          : "No se pudo procesar la solicitud.",
      );
    } finally {
      setProcessingId("");
    }
  }

  return (
    <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_3px_16px_rgba(15,23,42,.025)]">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:px-6">
        <div>
          <h2 className="text-[15px] font-semibold text-slate-900">
            Solicitudes de contratistas
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Verifica el código antes de habilitar el acceso.
          </p>
        </div>
        <button
          className="secondary-button"
          onClick={() => void loadRequests()}
          disabled={loading || Boolean(processingId)}
        >
          ↻ Actualizar
        </button>
      </div>
      {error && (
        <div
          role="alert"
          className="m-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="m-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {notice}
        </div>
      )}
      {loading ? (
        <div className="space-y-3 p-6">
          <div className="skeleton h-16" />
          <div className="skeleton h-16" />
        </div>
      ) : requests.length === 0 ? (
        <div className="px-6 py-16 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-50 text-slate-400">
            <Icon name="check" size={22} />
          </div>
          <h3 className="mt-4 text-sm font-semibold text-slate-800">
            No hay solicitudes pendientes
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Las nuevas solicitudes aparecerán aquí para su revisión.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {requests.map((request) => (
            <article
              key={request.id}
              className="flex flex-col justify-between gap-4 px-5 py-5 sm:flex-row sm:items-center sm:px-6"
            >
              <div className="min-w-0">
                {request.name && (
                  <p className="truncate text-sm font-semibold text-slate-800">
                    {request.name}
                  </p>
                )}
                <p className="truncate text-xs text-slate-600">
                  {request.email}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span>
                    Código:{" "}
                    <strong className="font-semibold text-slate-700">
                      {request.contractorId}
                    </strong>
                  </span>
                  <span>Recibida: {submittedAt(request.createdAt)}</span>
                </div>
              </div>
              <div className="flex shrink-0 gap-2">
                <button
                  className="primary-button"
                  onClick={() => void reviewRequest(request, "approve")}
                  disabled={Boolean(processingId)}
                >
                  {processingId === request.id ? (
                    "Procesando…"
                  ) : (
                    <>
                      <Icon name="check" size={16} />
                      Aprobar
                    </>
                  )}
                </button>
                <button
                  className="secondary-button text-rose-700 hover:text-rose-800"
                  onClick={() => void reviewRequest(request, "reject")}
                  disabled={Boolean(processingId)}
                >
                  Rechazar
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
      {!loading && requests.length > 0 && (
        <div className="border-t border-slate-100 px-5 py-3 text-[11px] text-slate-400 sm:px-6">
          {requests.length} solicitud{requests.length === 1 ? "" : "es"}{" "}
          pendiente{requests.length === 1 ? "" : "s"}
        </div>
      )}
    </section>
  );
}
