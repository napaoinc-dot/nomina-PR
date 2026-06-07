import React, { useState } from 'react';
import {
  Clock,
  Search,
  Check,
  RotateCcw,
  AlertCircle,
  HelpCircle,
  User,
  Coffee,
  CalendarCheck
} from 'lucide-react';
import { Employee, PayrollPeriod, Timecard, Role, PeriodType } from '../types';

interface TimecardEntryProps {
  activePeriod: PayrollPeriod | null;
  employees: Employee[];
  setPeriods: (action: (periods: PayrollPeriod[]) => PayrollPeriod[]) => void;
  currentUserRole: Role;
}

export default function TimecardEntry({
  activePeriod,
  employees,
  setPeriods,
  currentUserRole
}: TimecardEntryProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [isSavedSuccessfully, setIsSavedSuccessfully] = useState(false);

  // Solo se pueden editar tarjetas de tiempo si hay un periodo borrador activo
  const hasActiveDraft = activePeriod && activePeriod.status === 'Borrador';
  const activeEmployees = employees.filter((e) => e.active);

  // Inicializa o lee una tarjeta de tiempo para un empleado en el periodo actual
  const getTimecard = (employeeId: string): Timecard => {
    if (activePeriod && activePeriod.timecards[employeeId]) {
      return activePeriod.timecards[employeeId];
    }
    return {
      employeeId,
      hoursWorked: 0,
      overtimeHours: 0,
      doubletimeHours: 0,
      sickDaysUsed: 0,
      vacationDaysUsed: 0,
      bonuses: 0,
      commissions: 0,
      otherEarnings: 0,
    };
  };

  // Maneja cambios inline de inputs de la tarjeta
  const handleTimecardChange = (
    employeeId: string,
    field: keyof Timecard,
    value: number
  ) => {
    if (!hasActiveDraft) return;

    setPeriods((prevPeriods) => {
      return prevPeriods.map((period) => {
        if (period.id !== activePeriod.id) return period;

        const currentTimecards = { ...period.timecards };
        const existingCard = currentTimecards[employeeId] || {
          employeeId,
          hoursWorked: 0,
          overtimeHours: 0,
          doubletimeHours: 0,
          sickDaysUsed: 0,
          vacationDaysUsed: 0,
          bonuses: 0,
          commissions: 0,
          otherEarnings: 0,
        };

        currentTimecards[employeeId] = {
          ...existingCard,
          [field]: value,
        };

        return {
          ...period,
          timecards: currentTimecards,
        };
      });
    });
  };

  // Autorellena jornada regular según tipo de periodo para agilizar horas
  const autoFillHours = () => {
    if (!hasActiveDraft) return;

    let defaultHours = 80; // Quincenal o bisemanal estándar
    if (activePeriod.periodType === PeriodType.Semanal) {
      defaultHours = 40;
    } else if (activePeriod.periodType === PeriodType.Mensual) {
      defaultHours = 160;
    }

    setPeriods((prevPeriods) => {
      return prevPeriods.map((period) => {
        if (period.id !== activePeriod.id) return period;

        const updatedTimecards = { ...period.timecards };
        activeEmployees.forEach((emp) => {
          const current = updatedTimecards[emp.id] || {
            employeeId: emp.id,
            hoursWorked: 0,
            overtimeHours: 0,
            doubletimeHours: 0,
            sickDaysUsed: 0,
            vacationDaysUsed: 0,
            bonuses: 0,
            commissions: 0,
            otherEarnings: 0,
          };
          
          // Solo autocompletar si está en cero
          if (current.hoursWorked === 0) {
            updatedTimecards[emp.id] = {
              ...current,
              hoursWorked: emp.rateType === 'SalarioFijo' ? defaultHours : defaultHours,
            };
          }
        });

        return {
          ...period,
          timecards: updatedTimecards,
        };
      });
    });

    setIsSavedSuccessfully(true);
    setTimeout(() => setIsSavedSuccessfully(false), 2000);
  };

  // Re-establecer todas las horas del periodo actual a cero
  const clearPeriodHours = () => {
    if (!hasActiveDraft) return;
    if (confirm('¿Está seguro de limpiar y colocar en cero todos los datos de horas de este periodo?')) {
      setPeriods((prevPeriods) => {
        return prevPeriods.map((period) => {
          if (period.id !== activePeriod.id) return period;

          const clearedCards: Record<string, Timecard> = {};
          activeEmployees.forEach((emp) => {
            clearedCards[emp.id] = {
              employeeId: emp.id,
              hoursWorked: 0,
              overtimeHours: 0,
              doubletimeHours: 0,
              sickDaysUsed: 0,
              vacationDaysUsed: 0,
              bonuses: 0,
              commissions: 0,
              otherEarnings: 0,
            };
          });

          return {
            ...period,
            timecards: clearedCards,
          };
        });
      });
    }
  };

  // Filtrar empleados por búsqueda
  const filteredEmployees = activeEmployees.filter((emp) => {
    const fullName = `${emp.name} ${emp.lastName}`.toLowerCase();
    return fullName.includes(searchTerm.toLowerCase().trim()) || emp.ssnLast4.includes(searchTerm);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="font-sans font-semibold text-lg text-slate-900">Control de Tiempos y Horas</h2>
          <p className="text-xs text-slate-500 mt-1">
            Entrada de horas de trabajo, días de enfermedad/vacaciones y comisiones extraordinarias devengadas.
          </p>
        </div>

        {hasActiveDraft && (
          <div className="flex gap-2">
            <button
              onClick={autoFillHours}
              className="bg-slate-950 hover:bg-slate-800 text-white font-medium text-xs px-3.5 py-2 rounded-lg flex items-center gap-1.5 transition cursor-pointer"
            >
              <CalendarCheck className="w-3.5 h-3.5" />
              Autocompletar Jornada
            </button>
            <button
              onClick={clearPeriodHours}
              className="border border-slate-200 hover:bg-slate-50 text-slate-600 font-medium text-xs px-3.5 py-2 rounded-lg flex items-center gap-1.5 transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Limpiar Horas
            </button>
          </div>
        )}
      </div>

      {/* ESTADO PERIODO ALERTA */}
      {!activePeriod ? (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-lg p-4 flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold block text-sm">No hay un periodo de nómina seleccionado</span>
            Para registrar asistencia u horas trabajadas de sus empleados, primero debe ir a la sección de <strong className="underline">"Nóminas"</strong> y seleccionar/crear un periodo de pago en estatus de Proyecto (Borrador).
          </div>
        </div>
      ) : !hasActiveDraft ? (
        <div className="bg-slate-100 border border-slate-200 text-slate-700 text-xs rounded-lg p-4 flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold block text-sm">El periodo seleccionado está cerrado y Aprobado ({activePeriod.name})</span>
            Este periodo ya ha sido procesado de forma oficial y sus balances fueron acumulados en los archivos. No es posible editar las tarjetas de tiempo de un periodo cerrado. Seleccione un nuevo periodo en estatus de Borrador.
          </div>
        </div>
      ) : (
        <div className="bg-blue-50/50 border border-blue-100 rounded-xl p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="space-y-1">
            <span className="text-[10px] font-semibold text-blue-600 uppercase tracking-widest block font-sans">Periodo Abierto para Registro</span>
            <h3 className="font-semibold text-sm text-slate-900 font-sans">{activePeriod.name}</h3>
            <span className="text-xs text-slate-500 block">
              Fechas de cobertura: <strong>{activePeriod.startDate}</strong> al <strong>{activePeriod.endDate}</strong> • Pago: <strong>{activePeriod.payDate}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500 bg-white border border-slate-100 rounded-lg px-3 py-2 shrink-0">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
            Modo Edición Rápida habilitado para: <strong>{currentUserRole}</strong>
          </div>
        </div>
      )}

      {isSavedSuccessfully && (
        <div className="bg-emerald-50 border border-emerald-100 text-emerald-800 text-xs rounded-lg p-3 flex items-center gap-1.5">
          <Check className="w-4 h-4 text-emerald-500" />
          Datos guardados y actualizados en el archivo local de la quincena.
        </div>
      )}

      {/* BUSQUEDA Y HOJA DE TIEMPOS */}
      {activePeriod && (
        <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-sm">
          <div className="p-4 border-b border-slate-100 bg-slate-50/40 flex items-center justify-between gap-4">
            <div className="relative max-w-xs w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por empleado o SSN..."
                className="w-full bg-white border border-slate-200 pl-9 pr-3 py-1.5 rounded-lg text-xs outline-none focus:border-blue-500 transition"
              />
            </div>
            <div className="text-[11px] text-slate-400 font-mono text-right hidden sm:block">
              Presione <kbd className="bg-slate-100 px-1 border rounded text-slate-500">TAB</kbd> para avanzar ágilmente al siguiente campo.
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[800px]">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70">
                  <th className="p-3 text-[10px] font-semibold text-slate-500 uppercase tracking-wider w-1/4">Empleado</th>
                  <th className="p-3 text-[10px] font-semibold text-slate-500 uppercase tracking-wider text-center">Horas Regular</th>
                  <th className="p-3 text-[10px] font-semibold text-slate-500 uppercase tracking-wider text-center">Horas Extra (1.5x)</th>
                  <th className="p-3 text-[10px] font-semibold text-slate-500 uppercase tracking-wider text-center">Vacaciones (Días)</th>
                  <th className="p-3 text-[10px] font-semibold text-slate-500 uppercase tracking-wider text-center">Enfermedad (Días)</th>
                  <th className="p-3 text-[10px] font-semibold text-slate-500 uppercase tracking-wider text-center">Comisiones ($)</th>
                  <th className="p-3 text-[10px] font-semibold text-slate-500 uppercase tracking-wider text-center">Bonos / Navidad ($)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredEmployees.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400 font-mono">
                      No se encontraron empleados activos que coincidan.
                    </td>
                  </tr>
                ) : (
                  filteredEmployees.map((emp) => {
                    const card = getTimecard(emp.id);
                    const isWeekly = activePeriod.periodType === PeriodType.Semanal;
                    const defaultRegularLimit = isWeekly ? 40 : 80;

                    return (
                      <tr key={emp.id} className="hover:bg-slate-50/30 transition">
                        {/* DETALLE EMPLEADO */}
                        <td className="p-3">
                          <div className="flex items-center gap-1.5">
                            <div className="w-7 h-7 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center font-semibold text-xs shrink-0">
                              {emp.name[0]}{emp.lastName[0]}
                            </div>
                            <div className="truncate">
                              <span className="font-semibold text-slate-800 block truncate">
                                {emp.name} {emp.lastName}
                              </span>
                              <span className="text-[10px] text-slate-400 font-mono">
                                {emp.rateType === 'SalarioFijo' ? 'Asalariado' : `$${emp.hourlyRate.toFixed(2)}/hr`} • SSN: {(() => {
                                  const clean = emp.ssnLast4.replace(/\D/g, '');
                                  if (clean.length === 9) {
                                    return `${clean.slice(0, 3)}-${clean.slice(3, 5)}-${clean.slice(5)}`;
                                  }
                                  return `***-**-${emp.ssnLast4}`;
                                })()}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* HORAS REGULARES */}
                        <td className="p-1.5 text-center">
                          <div className="inline-flex flex-col items-center">
                            <input
                              type="number"
                              disabled={!hasActiveDraft}
                              value={card.hoursWorked || ''}
                              onChange={(e) => handleTimecardChange(emp.id, 'hoursWorked', Math.max(0, parseFloat(e.target.value) || 0))}
                              className="w-18 text-center text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-200/80 rounded px-1.5 py-1 outline-none focus:border-blue-500 focus:bg-white"
                              placeholder="0"
                            />
                            {card.hoursWorked > defaultRegularLimit && (
                              <span className="text-[9px] text-amber-600 mt-0.5 font-medium">Over {defaultRegularLimit}h</span>
                            )}
                          </div>
                        </td>

                        {/* HORAS EXTRA */}
                        <td className="p-1.5 text-center">
                          <input
                            type="number"
                            disabled={!hasActiveDraft}
                            value={card.overtimeHours || ''}
                            onChange={(e) => handleTimecardChange(emp.id, 'overtimeHours', Math.max(0, parseFloat(e.target.value) || 0))}
                            className="w-18 text-center text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-200/80 rounded px-1.5 py-1 outline-none focus:border-blue-500 focus:bg-white"
                            placeholder="0"
                          />
                        </td>

                        {/* VACACIONES UTILIZADAS EN DIAS */}
                        <td className="p-1.5 text-center">
                          <div className="inline-flex flex-col items-center">
                            <input
                              type="number"
                              step="0.5"
                              disabled={!hasActiveDraft}
                              value={card.vacationDaysUsed || ''}
                              onChange={(e) => handleTimecardChange(emp.id, 'vacationDaysUsed', Math.max(0, parseFloat(e.target.value) || 0))}
                              className="w-18 text-center text-xs font-semibold text-indigo-700 bg-indigo-50/50 border border-indigo-100 rounded px-1.5 py-1 outline-none focus:border-blue-400 focus:bg-white"
                              placeholder="0"
                            />
                            <span className="text-[9px] text-slate-400 mt-0.5">Saldo: {emp.vacationBalanceDays.toFixed(1)}d</span>
                          </div>
                        </td>

                        {/* ENFERMEDAD UTILIZADOS EN DIAS */}
                        <td className="p-1.5 text-center">
                          <div className="inline-flex flex-col items-center">
                            <input
                              type="number"
                              step="0.5"
                              disabled={!hasActiveDraft}
                              value={card.sickDaysUsed || ''}
                              onChange={(e) => handleTimecardChange(emp.id, 'sickDaysUsed', Math.max(0, parseFloat(e.target.value) || 0))}
                              className="w-18 text-center text-xs font-semibold text-emerald-700 bg-emerald-50/50 border border-emerald-100 rounded px-1.5 py-1 outline-none focus:border-blue-400 focus:bg-white"
                              placeholder="0"
                            />
                            <span className="text-[9px] text-slate-400 mt-0.5">Saldo: {emp.sickBalanceDays.toFixed(1)}d</span>
                          </div>
                        </td>

                        {/* COMISIONES */}
                        <td className="p-1.5 text-center">
                          <input
                            type="number"
                            disabled={!hasActiveDraft}
                            value={card.commissions || ''}
                            onChange={(e) => handleTimecardChange(emp.id, 'commissions', Math.max(0, parseFloat(e.target.value) || 0))}
                            className="w-20 text-center text-xs text-slate-800 bg-slate-50 border border-slate-200/80 rounded px-1.5 py-1 outline-none focus:border-blue-500 focus:bg-white"
                            placeholder="0.00"
                          />
                        </td>

                        {/* BONOS */}
                        <td className="p-1.5 text-center">
                          <input
                            type="number"
                            disabled={!hasActiveDraft}
                            value={card.bonuses || ''}
                            onChange={(e) => handleTimecardChange(emp.id, 'bonuses', Math.max(0, parseFloat(e.target.value) || 0))}
                            className="w-20 text-center text-xs text-slate-800 bg-slate-50 border border-slate-200/80 rounded px-1.5 py-1 outline-none focus:border-blue-500 focus:bg-white"
                            placeholder="0.00"
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="p-4 border-t border-slate-100 bg-slate-50/20 text-right">
            <span className="text-xs text-slate-400 mr-2">
              Los cambios en la tarjeta se graban automáticamente en tiempo de edición.
            </span>
            <button
              onClick={() => {
                setIsSavedSuccessfully(true);
                setTimeout(() => setIsSavedSuccessfully(false), 2000);
              }}
              disabled={!hasActiveDraft}
              className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-medium text-xs px-5 py-2 rounded-lg cursor-pointer transition shadow-sm"
            >
              Confirmar y Grabar Periodo
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
