"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { type Turno } from "@/lib/mock-data";
import { getTurnos } from "@/lib/turno-store";
import { PROFESIONAL_COLORES, getColorProfesional } from "@/lib/profesional-colors";
import { Plus, ChevronLeft, ChevronRight, Search, X } from "lucide-react";

import { VistaDia } from "@/components/agenda/VistaDia";
import { VistaSemana } from "@/components/agenda/VistaSemana";
import { VistaMes } from "@/components/agenda/VistaMes";
import { NuevoTurnoPanel } from "@/components/agenda/NuevoTurnoPanel";

type Vista = "dia" | "semana" | "mes";

// Fecha de HOY real del sistema, fijada al mediodía local para evitar
// corrimientos de día al serializar con toISOString().
function hoy(): Date {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  return d;
}

const MESES = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
const DIAS_SEMANA = ["Domingo","Lunes","Martes","Miércoles","Jueves","Viernes","Sábado"];

function formatTitle(fecha: Date, vista: Vista): string {
  if (vista === "dia") {
    return `${DIAS_SEMANA[fecha.getDay()]} ${fecha.getDate()} de ${MESES[fecha.getMonth()]}`;
  }
  if (vista === "semana") {
    const lunes = new Date(fecha);
    const offset = (lunes.getDay() + 6) % 7;
    lunes.setDate(lunes.getDate() - offset);
    const domingo = new Date(lunes);
    domingo.setDate(domingo.getDate() + 6);
    if (lunes.getMonth() === domingo.getMonth()) {
      return `${lunes.getDate()} – ${domingo.getDate()} de ${MESES[lunes.getMonth()]}`;
    }
    return `${lunes.getDate()} ${MESES[lunes.getMonth()]} – ${domingo.getDate()} ${MESES[domingo.getMonth()]}`;
  }
  return `${MESES[fecha.getMonth()]} ${fecha.getFullYear()}`;
}

function navegar(fecha: Date, vista: Vista, dir: number): Date {
  const d = new Date(fecha);
  if (vista === "dia") d.setDate(d.getDate() + dir);
  else if (vista === "semana") d.setDate(d.getDate() + 7 * dir);
  else d.setMonth(d.getMonth() + dir);
  return d;
}

function filtrarPorFecha(lista: Turno[], fecha: Date, vista: Vista) {
  const dateStr = fecha.toISOString().split("T")[0];
  if (vista === "dia") return lista.filter((t) => t.date === dateStr);
  if (vista === "semana") {
    const lunes = new Date(fecha);
    const offset = (lunes.getDay() + 6) % 7;
    lunes.setDate(lunes.getDate() - offset);
    const domingo = new Date(lunes);
    domingo.setDate(domingo.getDate() + 6);
    const from = lunes.toISOString().split("T")[0];
    const to   = domingo.toISOString().split("T")[0];
    return lista.filter((t) => t.date >= from && t.date <= to);
  }
  return lista;
}

export default function AgendaPage() {
  const [vista, setVista] = useState<Vista>("dia");
  const [fecha, setFecha] = useState(hoy());
  const [lista, setLista] = useState<Turno[]>([]);
  const [panelOpen, setPanelOpen] = useState(false);
  const [slotTime, setSlotTime] = useState<string | undefined>();
  const [slotDate, setSlotDate] = useState<string | undefined>();
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => { setLista(getTurnos()); }, []);

  const title = formatTitle(fecha, vista);

  // Turnos filtrados: primero por fecha/vista, luego por búsqueda
  const turnosFiltrados = useMemo(() => {
    let base = filtrarPorFecha(lista, fecha, vista);
    const q = searchQuery.trim().toLowerCase();
    if (q.length >= 2) {
      base = base.filter(
        (t) =>
          t.patientName.toLowerCase().includes(q) ||
          t.profesional.toLowerCase().includes(q)
      );
    }
    return base;
  }, [lista, fecha, vista, searchQuery]);

  const searching = searchQuery.trim().length >= 2;
  const turnosDiaActual = lista.filter((t) => t.date === fecha.toISOString().split("T")[0]).length;

  const handleClickSlot = useCallback((time: string) => {
    setSlotTime(time);
    setSlotDate(fecha.toISOString().split("T")[0]);
    setPanelOpen(true);
  }, [fecha]);

  function handleClickDia(dateStr: string) {
    setFecha(new Date(dateStr + "T12:00:00"));
    setVista("dia");
  }

  return (
    <div>
      <PageHeader
        title="Agenda"
        subtitle={
          searching
            ? `${turnosFiltrados.length} resultado${turnosFiltrados.length !== 1 ? "s" : ""} para "${searchQuery}"`
            : vista === "dia"
              ? `${turnosDiaActual} turnos programados`
              : "Gestión de turnos y disponibilidad"
        }
        action={
          <Button icon={<Plus className="w-4 h-4" />} onClick={() => {
            setSlotTime(undefined);
            setSlotDate(fecha.toISOString().split("T")[0]);
            setPanelOpen(true);
          }}>
            Nuevo turno
          </Button>
        }
      />

      <Card padding={false}>
        {/* ── Toolbar principal ── */}
        <div className="px-4 h-14 flex items-center justify-between gap-3 border-b border-slate-100">
          {/* Toggle vistas */}
          <div className="flex items-center bg-slate-100 rounded-lg p-0.5 flex-shrink-0">
            {(["dia", "semana", "mes"] as Vista[]).map((v) => (
              <button
                key={v}
                onClick={() => setVista(v)}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-all
                  ${vista === v
                    ? "bg-white text-slate-800 shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                  }`}
              >
                {v === "dia" ? "Día" : v === "semana" ? "Semana" : "Mes"}
              </button>
            ))}
          </div>

          {/* ── BUSCADOR GLOBAL ── */}
          <div className="relative flex-1 max-w-[280px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar paciente o profesional..."
              className="input-field pl-9 pr-8 h-9 text-[13px] w-full"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-300
                  hover:text-slate-500 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Navegación de fecha */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              onClick={() => setFecha(navegar(fecha, vista, -1))}
              className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-400 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-semibold text-slate-700 min-w-[180px] text-center">
              {title}
            </span>
            <button
              onClick={() => setFecha(navegar(fecha, vista, 1))}
              className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-400 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => { setVista("dia"); setFecha(hoy()); }}
              className="ml-1 text-xs font-semibold text-teal-600 bg-teal-50
                px-2.5 py-1.5 rounded-lg hover:bg-teal-100 transition-colors"
            >
              Hoy
            </button>
          </div>
        </div>

        {/* ── LEYENDA DE PROFESIONALES ── */}
        <div className="px-4 py-2 flex items-center gap-5 border-b border-slate-100 bg-slate-50/50">
          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider flex-shrink-0">
            Profesionales:
          </span>
          {Object.entries(PROFESIONAL_COLORES).map(([nombre, col]) => (
            <button
              key={nombre}
              onClick={() => setSearchQuery(searchQuery === nombre ? "" : nombre)}
              className={`flex items-center gap-1.5 transition-all rounded px-1.5 py-0.5
                ${searchQuery === nombre
                  ? "bg-white shadow-sm ring-1 ring-slate-200"
                  : "hover:bg-white/60"
                }`}
              title={`Filtrar por ${nombre}`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                style={{ backgroundColor: col.hex }}
              />
              <span className={`text-[12px] font-medium
                ${searchQuery === nombre ? "text-slate-800" : "text-slate-500"}`}>
                {nombre}
              </span>
            </button>
          ))}

          {/* Resultado del filtro activo */}
          {searching && (
            <span className="ml-auto text-[11px] text-teal-600 font-semibold">
              {turnosFiltrados.length} turno{turnosFiltrados.length !== 1 ? "s" : ""}
            </span>
          )}
        </div>

        {/* ── Vistas ── */}
        {searching && turnosFiltrados.length === 0 ? (
          <div className="py-16 text-center">
            <Search className="w-8 h-8 text-slate-200 mx-auto mb-3" />
            <p className="text-sm text-slate-400">
              Sin resultados para <span className="font-semibold">"{searchQuery}"</span>
            </p>
            <button
              onClick={() => setSearchQuery("")}
              className="mt-2 text-xs text-teal-600 hover:underline"
            >
              Limpiar búsqueda
            </button>
          </div>
        ) : (
          <>
            {vista === "dia" && (
              <VistaDia turnos={turnosFiltrados} onClickSlot={handleClickSlot} />
            )}
            {vista === "semana" && (
              <VistaSemana turnos={turnosFiltrados} fechaBase={fecha} onClickDia={handleClickDia} />
            )}
            {vista === "mes" && (
              <VistaMes turnos={turnosFiltrados} fechaBase={fecha} onClickDia={handleClickDia} />
            )}
          </>
        )}
      </Card>

      <NuevoTurnoPanel
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        defaultDate={slotDate}
        defaultTime={slotTime}
        onCreated={(t) => {
          setLista(getTurnos());
          setVista("dia");
          setFecha(new Date(t.date + "T12:00:00"));
          setPanelOpen(false);
        }}
      />
    </div>
  );
}
