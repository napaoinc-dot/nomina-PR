import React, { useState } from 'react';
import {
  Users,
  Plus,
  Edit2,
  Trash2,
  CheckCircle,
  XCircle,
  Calendar,
  DollarSign,
  Briefcase,
  AlertCircle
} from 'lucide-react';
import { Employee, EmployeeType, RateType, LawPeriod, Role, ClientCompany } from '../types';

interface EmployeeManagerProps {
  employees: Employee[];
  setEmployees: (employees: Employee[]) => void;
  clients: ClientCompany[];
  currentUserRole: Role;
  activeClientId?: string;
}

export default function EmployeeManager({
  employees,
  setEmployees,
  clients,
  currentUserRole,
  activeClientId
}: EmployeeManagerProps) {
  const isAdmin = currentUserRole === Role.Admin;

  // Estado del formulario
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showAllEmployees, setShowAllEmployees] = useState(false);

  const [name, setName] = useState('');
  const [lastName, setLastName] = useState('');
  const [ssnLast4, setSsnLast4] = useState('');
  const [selectedClientId, setSelectedClientId] = useState<string>(() => {
    return activeClientId || clients[0]?.id || '';
  });
  const [employeeType, setEmployeeType] = useState<EmployeeType>(EmployeeType.Completo);
  const [hireDate, setHireDate] = useState('2026-05-01');
  const [active, setActive] = useState(true);
  const [rateType, setRateType] = useState<RateType>(RateType.PorHora);
  const [hourlyRate, setHourlyRate] = useState<number>(12.00);
  const [monthlySalary, setMonthlySalary] = useState<number>(2500);
  const [subjectToChoferil, setSubjectToChoferil] = useState(false);
  const [exemptPRTax, setExemptPRTax] = useState(false);
  const [lawPeriod, setLawPeriod] = useState<LawPeriod>(LawPeriod.Post2017);
  const [yearsOfServiceRange, setYearsOfServiceRange] = useState<'1' | '2-5' | '5-15' | '15+'>('1');
  const [vacationBalanceDays, setVacationBalanceDays] = useState<number>(0);
  const [sickBalanceDays, setSickBalanceDays] = useState<number>(0);
  const [customVacationRateMonthly, setCustomVacationRateMonthly] = useState<number>(1.25);
  const [customSickRateMonthly, setCustomSickRateMonthly] = useState<number>(1.0);

  // Mensaje de éxito o error
  const [message, setMessage] = useState<string | null>(null);

  // Filtrar empleados por la empresa escogida para evitar confusión, permitiendo el bypass para ver todos
  const displayedEmployees = (activeClientId && !showAllEmployees)
    ? employees.filter((emp) => emp.clientId === activeClientId)
    : employees;

  // Auto-ajusta el rango de antigüedad y ley en base a la Fecha de Contratación
  const handleHireDateChange = (dateStr: string) => {
    setHireDate(dateStr);
    const hireYear = new Date(dateStr).getFullYear();
    
    // Si se contrató antes de 2017 (Reforma laboral de Feb 2017), ley es Pre-2017
    if (hireYear < 2017) {
      setLawPeriod(LawPeriod.Pre2017);
      setYearsOfServiceRange('15+');
    } else {
      setLawPeriod(LawPeriod.Post2017);
      
      // Estimar rango de años de servicio hasta el corriente año (simulando que estamos en 2026)
      const currentYear = 2026;
      const diffYears = currentYear - hireYear;
      if (diffYears < 2) {
        setYearsOfServiceRange('1');
      } else if (diffYears < 6) {
        setYearsOfServiceRange('2-5');
      } else if (diffYears < 15) {
        setYearsOfServiceRange('5-15');
      } else {
        setYearsOfServiceRange('15+');
      }
    }
  };

  const resetForm = () => {
    setIsEditing(false);
    setEditingId(null);
    setName('');
    setLastName('');
    setSsnLast4('');
    setSelectedClientId(activeClientId || clients[0]?.id || '');
    setEmployeeType(EmployeeType.Completo);
    setHireDate('2026-05-01');
    setActive(true);
    setRateType(RateType.PorHora);
    setHourlyRate(12.00);
    setMonthlySalary(2500);
    setSubjectToChoferil(false);
    setExemptPRTax(false);
    setLawPeriod(LawPeriod.Post2017);
    setYearsOfServiceRange('1');
    setVacationBalanceDays(0);
    setSickBalanceDays(0);
    setCustomVacationRateMonthly(1.25);
    setCustomSickRateMonthly(1.0);
  };

  const startCreate = () => {
    resetForm();
    setIsEditing(true);
  };

  const startEdit = (emp: Employee) => {
    setEditingId(emp.id);
    setName(emp.name);
    setLastName(emp.lastName);
    const clean = emp.ssnLast4.replace(/\D/g, '');
    let formatted = clean;
    if (clean.length === 9) {
      formatted = `${clean.slice(0, 3)}-${clean.slice(3, 5)}-${clean.slice(5)}`;
    }
    setSsnLast4(formatted);
    setSelectedClientId(emp.clientId || activeClientId || clients[0]?.id || '');
    setEmployeeType(emp.employeeType);
    setHireDate(emp.hireDate);
    setActive(emp.active);
    setRateType(emp.rateType);
    setHourlyRate(emp.hourlyRate);
    setMonthlySalary(emp.monthlySalary);
    setSubjectToChoferil(emp.subjectToChoferil);
    setExemptPRTax(emp.exemptPRTax);
    setLawPeriod(emp.lawPeriod);
    setYearsOfServiceRange(emp.yearsOfServiceRange);
    setVacationBalanceDays(emp.vacationBalanceDays);
    setSickBalanceDays(emp.sickBalanceDays);
    setCustomVacationRateMonthly(emp.customVacationRateMonthly ?? 1.25);
    setCustomSickRateMonthly(emp.customSickRateMonthly ?? 1.0);
    setIsEditing(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;

    if (!name || !lastName) {
      alert('Por favor complete el nombre y apellidos.');
      return;
    }

    const cleanSSN = ssnLast4.replace(/\D/g, '');
    if (cleanSSN.length !== 9) {
      alert('El Seguro Social debe contener exactamente 9 números.');
      return;
    }

    const newEmployee: Employee = {
      id: editingId || `emp-${Date.now()}`,
      clientId: selectedClientId,
      name: name.trim(),
      lastName: lastName.trim(),
      ssnLast4: cleanSSN,
      employeeType,
      hireDate,
      active,
      rateType,
      hourlyRate: rateType === RateType.PorHora ? hourlyRate : 0,
      monthlySalary: rateType === RateType.SalarioFijo ? monthlySalary : 0,
      subjectToChoferil,
      exemptPRTax,
      lawPeriod,
      yearsOfServiceRange,
      vacationBalanceDays,
      sickBalanceDays,
      customVacationRateMonthly: lawPeriod === LawPeriod.Custom ? customVacationRateMonthly : undefined,
      customSickRateMonthly: lawPeriod === LawPeriod.Custom ? customSickRateMonthly : undefined,
    };

    let updatedEmployees: Employee[];
    if (editingId) {
      updatedEmployees = employees.map((emp) => (emp.id === editingId ? newEmployee : emp));
      setMessage('Empleado actualizado exitosamente.');
    } else {
      updatedEmployees = [...employees, newEmployee];
      setMessage('Empleado agregado exitosamente.');
    }

    setEmployees(updatedEmployees);
    resetForm();
    setTimeout(() => setMessage(null), 3500);
  };

  const handleDelete = (id: string, nameStr: string) => {
    if (!isAdmin) return;
    if (confirm(`¿Está seguro de eliminar a ${nameStr}? Esta acción es irreversible.`)) {
      const updated = employees.filter((emp) => emp.id !== id);
      setEmployees(updated);
      setMessage('Empleado eliminado correctamente.');
      setTimeout(() => setMessage(null), 3000);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="font-sans font-semibold text-lg text-slate-900">Gestión de Empleados</h2>
          <p className="text-xs text-slate-500 mt-1">
            Registro patronal de trabajadores, contratación y acumulación de licencias vigentes en Puerto Rico (Leyes 180-1998 y 4-2017).
          </p>
        </div>

        {isAdmin && !isEditing && (
          <button
            onClick={startCreate}
            className="bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-4 py-2.5 rounded-lg flex items-center gap-1.5 transition shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nuevo Empleado
          </button>
        )}
      </div>

      {message && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg p-3 flex items-center gap-2">
          <CheckCircle className="w-4 h-4" />
          {message}
        </div>
      )}

      {/* ROL EXCLUSIVO INDICADOR */}
      {!isAdmin && (
        <div className="bg-sky-50 border border-sky-100 text-sky-800 text-xs rounded-lg p-3.5 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-sky-500 mt-0.5 shrink-0" />
          <div>
            <span className="font-semibold block">Nivel de Acceso Limitado (Personal Regular)</span>
            Puede ver la lista de personal, pero solo el administrador de nómina tiene autorización para insertar, editar o rescindir empleados.
          </div>
        </div>
      )}

      {/* FORMULARIO DE EDICIÓN / REGISTRO */}
      {isEditing && isAdmin && (
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 md:p-6 shadow-sm">
          <h3 className="font-semibold text-sm text-slate-900 border-b border-slate-100 pb-3 mb-5">
            {editingId ? 'Editar Información del Empleado' : 'Registrar Nuevo Empleado en Puerto Rico'}
          </h3>

          <form onSubmit={handleSave} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Selección de Compañía */}
              {clients.length > 0 && (
                <div className="md:col-span-3 bg-slate-50 border border-slate-200/60 rounded-xl p-3 flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                    <Briefcase className="w-3.5 h-3.5 text-blue-600 animate-pulse" />
                    Compañía / Cliente de Arsius Asociado *
                  </label>
                  <select
                    value={selectedClientId}
                    onChange={(e) => setSelectedClientId(e.target.value)}
                    className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500 font-medium"
                  >
                    {clients.filter(c => c.active).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} — EIN: {c.ein} ({c.industry})
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-slate-400">Asigne el empleado a una de sus empresas clientes habilitadas para reportar tiempos.</p>
                </div>
              )}

              <div>
                <label className="text-xs font-medium text-slate-500 block mb-1">Nombre</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:bg-white focus:border-blue-500"
                  placeholder="Ej: Luis Alejandro"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-500 block mb-1">Apellidos</label>
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:bg-white focus:border-blue-500"
                  placeholder="Ej: Rivera Santiago"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-500 block mb-1">Seguro Social (9 Dígitos)</label>
                <input
                  type="text"
                  maxLength={11}
                  required
                  value={ssnLast4}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^\d]/g, '');
                    let formatted = raw;
                    if (raw.length > 3 && raw.length <= 5) {
                      formatted = `${raw.slice(0, 3)}-${raw.slice(3)}`;
                    } else if (raw.length > 5) {
                      formatted = `${raw.slice(0, 3)}-${raw.slice(3, 5)}-${raw.slice(5, 9)}`;
                    }
                    setSsnLast4(formatted);
                  }}
                  className="w-full text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:bg-white focus:border-blue-500"
                  placeholder="Ej: 000-00-0000"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-medium text-slate-500 block mb-1">Fecha de Ingreso</label>
                <input
                  type="date"
                  required
                  value={hireDate}
                  onChange={(e) => handleHireDateChange(e.target.value)}
                  className="w-full text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:bg-white focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-500 block mb-1">Tipo de Empleado</label>
                <select
                  value={employeeType}
                  onChange={(e) => setEmployeeType(e.target.value as EmployeeType)}
                  className="w-full text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:bg-white focus:border-blue-500"
                >
                  <option value={EmployeeType.Completo}>Tiempo Completo</option>
                  <option value={EmployeeType.Parcial}>Tiempo Parcial (Part-Time)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-500 block mb-1">Estado de Empleo</label>
                <select
                  value={active ? 'true' : 'false'}
                  onChange={(e) => setActive(e.target.value === 'true')}
                  className="w-full text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:bg-white focus:border-blue-500"
                >
                  <option value="true">Activo</option>
                  <option value="false">Inactivo / Terminado</option>
                </select>
              </div>
            </div>

            {/* MONTO DE COMPENSACIÓN */}
            <div className="bg-slate-50 border border-slate-100 p-4 rounded-lg">
              <h4 className="font-semibold text-xs text-slate-700 mb-3 flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5" /> Esquema de Pago
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-medium text-slate-500 block mb-1">Método de Compensación</label>
                  <select
                    value={rateType}
                    onChange={(e) => setRateType(e.target.value as RateType)}
                    className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500"
                  >
                    <option value={RateType.PorHora}>Por Hora (Hourly)</option>
                    <option value={RateType.SalarioFijo}>Salario Fijo Mensual</option>
                  </select>
                </div>

                {rateType === RateType.PorHora ? (
                  <div>
                    <label className="text-xs font-medium text-slate-500 block mb-1">Tarifa por Hora ($)</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={hourlyRate}
                      onChange={(e) => setHourlyRate(Math.max(0, parseFloat(e.target.value) || 0))}
                      className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500"
                      placeholder="12.00"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="text-xs font-medium text-slate-500 block mb-1">Salario Fijo Mensual Brutal ($)</label>
                    <input
                      type="number"
                      step="1"
                      required
                      value={monthlySalary}
                      onChange={(e) => setMonthlySalary(Math.max(0, parseFloat(e.target.value) || 0))}
                      className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500"
                      placeholder="2500"
                    />
                  </div>
                )}

                <div className="flex flex-col justify-end py-1 space-y-2">
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={subjectToChoferil}
                      onChange={(e) => setSubjectToChoferil(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-100"
                    />
                    Chofer / Sujeto a Seguro Choferil
                  </label>

                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={exemptPRTax}
                      onChange={(e) => setExemptPRTax(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-100"
                    />
                    Exento de Retención Hacienda
                  </label>
                </div>
              </div>
            </div>

            {/* LEYES DE ACUMULACIÓN Y BALANCES */}
            <div className="bg-slate-50 border border-slate-100 p-4 rounded-lg space-y-4">
              <h4 className="font-semibold text-xs text-slate-700 flex items-center gap-1.5 border-b border-slate-200 pb-2">
                <Briefcase className="w-3.5 h-3.5" /> Acumulación de Vacaciones y Enfermedad (PR)
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-medium text-slate-500 block mb-1">Estatus Legal de Contratación</label>
                  <select
                    value={lawPeriod}
                    onChange={(e) => setLawPeriod(e.target.value as LawPeriod)}
                    className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500"
                  >
                    <option value={LawPeriod.Post2017}>Post-2017 (Ley 4-2017)</option>
                    <option value={LawPeriod.Pre2017}>Pre-2017 (Ley 180-1998 Grandfathered)</option>
                    <option value={LawPeriod.Custom}>Reglas Especiales / Personalizadas</option>
                  </select>
                </div>

                {lawPeriod === LawPeriod.Post2017 && (
                  <div>
                    <label className="text-xs font-medium text-slate-500 block mb-1">Rango de Antigüedad (Años)</label>
                    <select
                      value={yearsOfServiceRange}
                      onChange={(e) => setYearsOfServiceRange(e.target.value as any)}
                      className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none"
                    >
                      <option value="1">Año 1 (Acumula 0.50 d/mes)</option>
                      <option value="2-5">Años 2 a 5 (Acumula 0.75 d/mes)</option>
                      <option value="5-15">Años 5 a 15 (Acumula 1.00 d/mes)</option>
                      <option value="15+">Más de 15 años (Acumula 1.25 d/mes)</option>
                    </select>
                  </div>
                )}

                {lawPeriod === LawPeriod.Custom && (
                  <>
                    <div>
                      <label className="text-xs font-medium text-slate-500 block mb-1">Vacaciones días/mes</label>
                      <input
                        type="number"
                        step="0.01"
                        value={customVacationRateMonthly}
                        onChange={(e) => setCustomVacationRateMonthly(parseFloat(e.target.value) || 0)}
                        className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-slate-500 block mb-1">Enfermedad días/mes</label>
                      <input
                        type="number"
                        step="0.01"
                        value={customSickRateMonthly}
                        onChange={(e) => setCustomSickRateMonthly(parseFloat(e.target.value) || 0)}
                        className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none"
                      />
                    </div>
                  </>
                )}
              </div>

              {/* BALANCES DE APERTURA */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-200/50 pt-3">
                <div>
                  <label className="text-xs font-medium text-slate-500 block mb-1">
                    Balance Actual de Vacaciones (Días)
                  </label>
                  <input
                    type="number"
                    step="0.25"
                    value={vacationBalanceDays}
                    onChange={(e) => setVacationBalanceDays(parseFloat(e.target.value) || 0)}
                    className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    Se acumulará automáticamente periodo tras periodo al calificar.
                  </span>
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-500 block mb-1">
                    Balance Actual de Enfermedad (Días)
                  </label>
                  <input
                    type="number"
                    step="0.25"
                    value={sickBalanceDays}
                    onChange={(e) => setSickBalanceDays(parseFloat(e.target.value) || 0)}
                    className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={resetForm}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-xs px-4 py-2 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-5 py-2 rounded-lg cursor-pointer"
              >
                Guardar Cambios
              </button>
            </div>
          </form>
        </div>
      )}

      {/* LISTADO DE TRABAJADORES */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-sm">
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
            <span className="font-semibold text-xs text-slate-700 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-slate-400" />
              Nómina de Empleados Disponibles ({displayedEmployees.length})
            </span>
            <span className="text-[11px] text-slate-400 font-mono">
              Mostrando Activos e Inactivos
            </span>
          </div>

          {/* Opción de ver todos los empleados (Bypass de cliente activo) */}
          {activeClientId && isAdmin && (
            <div className="flex items-center gap-2 bg-blue-50/75 border border-blue-100 rounded-lg px-2.5 py-1.5 shadow-sm">
              <input
                id="toggle-all-employees"
                type="checkbox"
                checked={showAllEmployees}
                onChange={(e) => setShowAllEmployees(e.target.checked)}
                className="w-3.5 h-3.5 text-blue-600 border-slate-300 rounded focus:ring-blue-500 cursor-pointer"
              />
              <label htmlFor="toggle-all-employees" className="text-[11px] font-bold text-blue-900 select-none cursor-pointer">
                Ver todos los empleados (Bypass filtro de empresa)
              </label>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50">
                <th className="p-3 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Empleado</th>
                <th className="p-3 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">SSN (4)</th>
                <th className="p-3 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Contrato / Tipo</th>
                <th className="p-3 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Estatus Ley (PR)</th>
                <th className="p-3 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Salario / Tarifa</th>
                <th className="p-3 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Licencia Vac. / Enf.</th>
                <th className="p-3 text-[10px] font-semibold text-slate-500 uppercase tracking-wider text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {displayedEmployees.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400 font-mono">
                    Ningún registro de empleado para esta empresa en la base de datos local.
                  </td>
                </tr>
              ) : (
                displayedEmployees.map((emp) => {
                  return (
                    <tr key={emp.id} className={`hover:bg-slate-50/50 transition ${!emp.active ? 'opacity-65 bg-slate-50/30' : ''}`}>
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <div className={`p-1.5 rounded-full ${emp.active ? 'bg-blue-50 text-blue-600' : 'bg-slate-100 text-slate-400'}`}>
                            <Users className="w-3.5 h-3.5" />
                          </div>
                          <div>
                            <span className="font-medium text-slate-800 block">
                              {emp.name} {emp.lastName}
                            </span>
                            <div className="flex flex-col gap-0.5 mt-1">
                              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                                <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                Contratado: {emp.hireDate}
                              </span>
                              <span className="text-[10.5px] font-bold text-blue-600 flex items-center gap-1">
                                <Briefcase className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                                Empresa: {clients.find((c) => c.id === emp.clientId)?.name || 'Sin Empresa'}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="p-3 font-mono text-slate-600">
                        {(() => {
                          const clean = emp.ssnLast4.replace(/\D/g, '');
                          if (clean.length === 9) {
                            return `${clean.slice(0, 3)}-${clean.slice(3, 5)}-${clean.slice(5)}`;
                          }
                          return emp.ssnLast4.length === 4 ? `***-**-${emp.ssnLast4}` : emp.ssnLast4;
                        })()}
                      </td>

                      <td className="p-3">
                        <div className="space-y-0.5">
                          <span className={`inline-block px-1.5 py-0.5 rounded-full text-[10px] font-medium leading-none ${
                            emp.employeeType === EmployeeType.Completo 
                              ? 'bg-indigo-50 text-indigo-700 border border-indigo-100' 
                              : 'bg-teal-50 text-teal-700 border border-teal-100'
                          }`}>
                            {emp.employeeType}
                          </span>
                          {emp.subjectToChoferil && (
                            <span className="block text-[9px] text-amber-600 font-medium">
                              Seguro Choferil Activo
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="p-3 text-slate-600 font-mono">
                        {emp.lawPeriod === LawPeriod.Pre2017 ? (
                          <span className="text-blue-700" title="Premio Ley 180-1998 (Vacaciones 1.25 d/mes)">Pre-2017 (Ley 180)</span>
                        ) : emp.lawPeriod === LawPeriod.Post2017 ? (
                          <span className="text-slate-700" title={`Ley 4-2017. Rango: Años ${emp.yearsOfServiceRange}`}>
                            Post-2017 (Años {emp.yearsOfServiceRange})
                          </span>
                        ) : (
                          <span className="text-purple-700">Personalizado</span>
                        )}
                      </td>

                      <td className="p-3 font-medium text-slate-700">
                        {emp.rateType === RateType.PorHora ? (
                          <span>${emp.hourlyRate.toFixed(2)}/hora</span>
                        ) : (
                          <span>${emp.monthlySalary.toFixed(2)}/mes (Asalariado)</span>
                        )}
                      </td>

                      <td className="p-3">
                        <div className="space-y-0.5 text-[11px] text-slate-600">
                          <div className="flex justify-between w-28">
                            <span>Vacaciones:</span>
                            <span className="font-semibold text-indigo-600">{emp.vacationBalanceDays.toFixed(2)} d</span>
                          </div>
                          <div className="flex justify-between w-28">
                            <span>Enfermedad:</span>
                            <span className="font-semibold text-emerald-600">{emp.sickBalanceDays.toFixed(2)} d</span>
                          </div>
                        </div>
                      </td>

                      <td className="p-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          {emp.active ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-full mr-2">
                              <CheckCircle className="w-3 h-3" /> Activo
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded-full mr-2">
                              <XCircle className="w-3 h-3" /> Inactivo
                            </span>
                          )}

                          {isAdmin && (
                            <>
                              <button
                                onClick={() => startEdit(emp)}
                                className="p-1 hover:text-blue-600 text-slate-400 hover:bg-slate-100 rounded transition cursor-pointer"
                                title="Editar"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDelete(emp.id, `${emp.name} ${emp.lastName}`)}
                                className="p-1 hover:text-red-600 text-slate-400 hover:bg-slate-100 rounded transition cursor-pointer"
                                title="Eliminar"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
