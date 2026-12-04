import { useState, type FormEvent } from "react";
import { apiRequest } from "../../lib/api";
import { bogotaToday } from "../../lib/date";
import { dayNames, dayOrder } from "./scheduleConstants";

type Shift = { dayOfWeek: string; startTime: string; endTime: string };
const emptyShift = (): Shift => ({
  dayOfWeek: "MONDAY",
  startTime: "08:00",
  endTime: "17:00",
});

export function ScheduleForm({
  onClose,
  onSaved,
  token,
}: {
  onClose: () => void;
  onSaved: () => Promise<void>;
  token: string;
}) {
  const [contractorId, setContractorId] = useState("");
  const [validFrom, setValidFrom] = useState(bogotaToday());
  const [validUntil, setValidUntil] = useState("");
  const [shifts, setShifts] = useState<Shift[]>([emptyShift()]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await apiRequest("/api/schedules/bulk", token, {
        method: "POST",
        body: JSON.stringify({
          contractorId: contractorId.trim(),
          validFrom,
          validUntil: validUntil || null,
          schedules: shifts,
        }),
      });
      await onSaved();
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "No se pudieron guardar los horarios.",
      );
    } finally {
      setLoading(false);
    }
  }

  function updateShift(index: number, field: keyof Shift, value: string) {
    setShifts((current) =>
      current.map((shift, row) =>
        row === index ? { ...shift, [field]: value } : shift,
      ),
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="schedule-form-title"
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.15em] text-emerald-700">
              Programación
            </p>
            <h2
              id="schedule-form-title"
              className="mt-2 text-2xl font-semibold tracking-tight text-slate-900"
            >
              Nuevo horario
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Agrega varios días o franjas horarias para el mismo contratista.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Cerrar"
          >
            ✕
          </button>
        </div>

        <form onSubmit={submit} className="mt-7 space-y-5">
          <label className="block">
            <span className="label">Código del contratista</span>
            <input
              className="field"
              value={contractorId}
              onChange={(event) => setContractorId(event.target.value)}
              placeholder="Ej. CTR-001"
              required
            />
          </label>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-800">
                  Días y franjas ({shifts.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Puedes repetir un día si tiene otro horario.
                </p>
              </div>
              <button
                type="button"
                className="secondary-button"
                disabled={shifts.length >= 28}
                onClick={() => setShifts((current) => [...current, emptyShift()])}
              >
                + Agregar día/franja
              </button>
            </div>
            {shifts.map((shift, index) => (
              <div
                className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-[1.2fr_1fr_1fr_auto] sm:items-end"
                key={index}
              >
                <label className="block">
                  <span className="label">Día</span>
                  <select
                    className="field"
                    value={shift.dayOfWeek}
                    onChange={(event) =>
                      updateShift(index, "dayOfWeek", event.target.value)
                    }
                  >
                    {dayOrder.map((day) => (
                      <option value={day} key={day}>
                        {dayNames[day]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="label">Entrada</span>
                  <input
                    className="field"
                    type="time"
                    value={shift.startTime}
                    onChange={(event) =>
                      updateShift(index, "startTime", event.target.value)
                    }
                    required
                  />
                </label>
                <label className="block">
                  <span className="label">Salida</span>
                  <input
                    className="field"
                    type="time"
                    value={shift.endTime}
                    onChange={(event) =>
                      updateShift(index, "endTime", event.target.value)
                    }
                    required
                  />
                </label>
                <button
                  type="button"
                  className="secondary-button"
                  aria-label={`Quitar jornada ${index + 1}`}
                  disabled={shifts.length === 1}
                  onClick={() =>
                    setShifts((current) => current.filter((_, row) => row !== index))
                  }
                >
                  Quitar
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="label">Vigente desde</span>
              <input
                className="field"
                type="date"
                value={validFrom}
                onChange={(event) => setValidFrom(event.target.value)}
                required
              />
            </label>
            <label className="block">
              <span className="label">
                Vigente hasta <span className="font-normal text-slate-400">(opcional)</span>
              </span>
              <input
                className="field"
                type="date"
                value={validUntil}
                onChange={(event) => setValidUntil(event.target.value)}
              />
            </label>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700"
            >
              {error}
            </div>
          )}
          <div className="flex justify-end gap-3 border-t border-slate-100 pt-5">
            <button type="button" className="secondary-button" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="primary-button" disabled={loading}>
              {loading ? "Guardando…" : `Guardar ${shifts.length} jornada${shifts.length === 1 ? "" : "s"}`}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
