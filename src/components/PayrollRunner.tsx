import React, { useState } from 'react';
import {
  FileText,
  Plus,
  Play,
  CheckCircle2,
  Printer,
  ChevronRight,
  TrendingUp,
  Award,
  AlertTriangle,
  History,
  Coins,
  ArrowRightLeft,
  Check,
  X,
  ChevronLeft,
  User,
  Clock,
  Calendar,
  Download,
  Trash2,
  Edit
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import safeHtml2canvas from './safeHtml2canvas';
import { Employee, PayrollPeriod, CalculatedRoll, PeriodType, Role, DEFAULT_PR_CONFIG, Timecard, ClientCompany } from '../types';
import { calculateEmployeeRoll } from '../payrollEngine';
import ArsiusLogo from './ArsiusLogo';

interface PayrollRunnerProps {
  periods: PayrollPeriod[];
  setPeriods: (action: (periods: PayrollPeriod[]) => PayrollPeriod[]) => void;
  activePeriod: PayrollPeriod | null;
  setActivePeriodId: (id: string | null) => void;
  employees: Employee[];
  setEmployees: (employees: Employee[]) => void;
  currentUserRole: Role;
  activeClientId: string;
  clients?: ClientCompany[];
}

export default function PayrollRunner({
  periods,
  setPeriods,
  activePeriod,
  setActivePeriodId,
  employees,
  setEmployees,
  currentUserRole,
  activeClientId,
  clients
}: PayrollRunnerProps) {
  const isAdmin = currentUserRole === Role.Admin || currentUserRole === Role.Regular;

  const activeClient = clients?.find(c => c.id === activeClientId) || {
    id: activeClientId,
    name: 'Empresa Local Registrada Inc.',
    ein: 'XX-XXXXXXX',
    phone: '787-555-0100',
    email: '',
    industry: '',
    active: true,
    createdAt: ''
  };

  // Modales y vistas secundarias
  const [isCreatingPeriod, setIsCreatingPeriod] = useState(false);
  const [selectedStubRoll, setSelectedStubRoll] = useState<CalculatedRoll | null>(null);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);

  const handleExportPDF = async (roll: CalculatedRoll) => {
    setIsGeneratingPDF(true);

    try {
      const element = document.getElementById('print-area');
      if (!element) {
        alert('No se encontró el talonario para exportar.');
        return;
      }

      const canvas = await safeHtml2canvas(element, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        onclone: (clonedDoc) => {
          const clonedElement = clonedDoc.getElementById('print-area');
          if (clonedElement) {
            clonedElement.style.maxHeight = 'none';
            clonedElement.style.overflow = 'visible';
            clonedElement.style.padding = '15px';
          }
        }
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      
      const margin = 10;
      const contentWidth = pdfWidth - (margin * 2);
      const contentHeight = (canvas.height * contentWidth) / canvas.width;

      let finalHeight = contentHeight;
      let finalWidth = contentWidth;

      if (contentHeight > (pdfHeight - (margin * 2))) {
        const scaleFactor = (pdfHeight - (margin * 2)) / contentHeight;
        finalHeight = contentHeight * scaleFactor;
        finalWidth = contentWidth * scaleFactor;
      }

      const xPos = (pdfWidth - finalWidth) / 2;
      const yPos = 12;

      pdf.addImage(imgData, 'PNG', xPos, yPos, finalWidth, finalHeight);
      pdf.save(`Talonario_${roll.employeeName.replace(/\s+/g, '_')}_Periodo_${roll.periodId}.pdf`);
    } catch (err) {
      console.error('Error rendering PDF:', err);
      alert('Error al generar el PDF. Por favor utilice Imprimir Comprobante.');
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  // Estados para la edición de nómina/periodo
  const [isEditingPeriod, setIsEditingPeriod] = useState(false);
  const [editPeriodName, setEditPeriodName] = useState('');
  const [editStartDate, setEditStartDate] = useState('');
  const [editEndDate, setEditEndDate] = useState('');
  const [editPayDate, setEditPayDate] = useState('');

  const handleOpenEditPeriod = () => {
    if (!activePeriod) return;
    setEditPeriodName(activePeriod.name);
    setEditStartDate(activePeriod.startDate);
    setEditEndDate(activePeriod.endDate);
    setEditPayDate(activePeriod.payDate);
    setIsEditingPeriod(true);
  };

  const handleSaveEditPeriod = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePeriod) return;

    if (!editPeriodName.trim() || !editStartDate || !editEndDate || !editPayDate) {
      alert('Favor completar todos los campos obligatorios.');
      return;
    }

    setPeriods((prev) => {
      return prev.map((p) => {
        if (p.id === activePeriod.id) {
          return {
            ...p,
            name: editPeriodName,
            startDate: editStartDate,
            endDate: editEndDate,
            payDate: editPayDate,
          };
        }
        return p;
      });
    });

    setIsEditingPeriod(false);
    alert('Los detalles del periodo de nómina se han actualizado correctamente.');
  };

  const handleDeletePeriod = (period: PayrollPeriod) => {
    if (!isAdmin) return;
    
    const isApproved = period.status === 'Aprobado';
    const confirmMsg = isApproved
      ? `⚠️ ¡ATENCIÓN! La nómina "${period.name}" ya ha sido APROBADA y consolidada.\n\nAl borrarla, se eliminará el registro histórico de pagos y talonarios asociados de forma permanente.\nNota: Los balances de vacaciones/enfermedad ya acumulados o tomados en las fichas de los empleados no se revertirán automáticamente.\n\n¿Está seguro de que desea eliminar esta nómina para siempre?`
      : `¿Está seguro de que desea eliminar permanentemente la nómina en borrador "${period.name}" e invalidar los datos de horas registradas?`;
      
    if (confirm(confirmMsg)) {
      setPeriods((prev) => {
        const remaining = prev.filter((p) => p.id !== period.id);
        
        // Determinar un nuevo periodo activo si borramos el actual
        if (activePeriod && activePeriod.id === period.id) {
          const clientRemaining = remaining.filter((r) => r.clientId === activeClientId);
          if (clientRemaining.length > 0) {
            setActivePeriodId(clientRemaining[0].id);
          } else {
            setActivePeriodId(null);
          }
        }
        
        return remaining;
      });
      alert('La nómina ha sido eliminada con éxito.');
    }
  };

  // Estado para el asistente interactivo de preparación y confirmación paso a paso de nómina antes de aprobar
  const [isConfirmingWizardOpen, setIsConfirmingWizardOpen] = useState(false);
  const [wizardSelectedEmployeeId, setWizardSelectedEmployeeId] = useState<string | null>(null);
  const [wizardVerifiedEmployees, setWizardVerifiedEmployees] = useState<Record<string, boolean>>({});
  const [showApproveConfirmModal, setShowApproveConfirmModal] = useState(false);
  const [showApproveSuccessModal, setShowApproveSuccessModal] = useState(false);

  const openConfirmingWizard = () => {
    const activeCompEmployees = employees.filter(e => e.active && e.clientId === activeClientId);
    if (activeCompEmployees.length === 0) {
      alert('No hay empleados activos en esta empresa para preparar la nómina.');
      return;
    }
    const initialVerified: Record<string, boolean> = {};
    activeCompEmployees.forEach(e => {
      initialVerified[e.id] = false;
    });
    setWizardVerifiedEmployees(initialVerified);
    setWizardSelectedEmployeeId(activeCompEmployees[0].id);
    setIsConfirmingWizardOpen(true);
  };

  const handleWizardTimecardChange = (
    employeeId: string,
    field: keyof Timecard,
    value: number
  ) => {
    setPeriods((prevPeriods) => {
      return prevPeriods.map((period) => {
        if (period.id !== activePeriod!.id) return period;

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

  // Frecuencia corporativa predeterminada de la compañía
  const [companyFrequency, setCompanyFrequency] = useState<PeriodType>(PeriodType.Quincenal);

  React.useEffect(() => {
    const key = `pr_company_payroll_frequency_${activeClientId}`;
    const stored = localStorage.getItem(key) as PeriodType;
    if (stored) {
      setCompanyFrequency(stored);
    } else {
      setCompanyFrequency(PeriodType.Quincenal);
    }
  }, [activeClientId]);

  const handleUpdateCompanyFrequency = (freq: PeriodType) => {
    setCompanyFrequency(freq);
    localStorage.setItem(`pr_company_payroll_frequency_${activeClientId}`, freq);
  };

  const getSuggestedDates = (type: PeriodType) => {
    const start = new Date();
    const end = new Date();
    const pay = new Date();
    
    if (type === PeriodType.Semanal) {
      end.setDate(start.getDate() + 6);
      pay.setDate(end.getDate());
    } else if (type === PeriodType.Bisemanal) {
      end.setDate(start.getDate() + 13);
      pay.setDate(end.getDate());
    } else if (type === PeriodType.Quincenal) {
      end.setDate(start.getDate() + 14);
      pay.setDate(end.getDate());
    } else {
      end.setMonth(start.getMonth() + 1);
      end.setDate(end.getDate() - 1);
      pay.setDate(end.getDate());
    }

    const format = (d: Date) => d.toISOString().split('T')[0];
    return {
      startDate: format(start),
      endDate: format(end),
      payDate: format(pay)
    };
  };

  const openCreatePeriodModal = () => {
    setNewPeriodType(companyFrequency);
    const suggested = getSuggestedDates(companyFrequency);
    setNewStartDate(suggested.startDate);
    setNewEndDate(suggested.endDate);
    setNewPayDate(suggested.payDate);
    const dateStr = new Date(suggested.startDate).toLocaleDateString('es-PR', { month: 'long', year: 'numeric' });
    setNewPeriodName(`${companyFrequency} - ${dateStr}`);
    setIsCreatingPeriod(true);
  };

  // Formulario de periodo
  const [newPeriodName, setNewPeriodName] = useState('');
  const [newPeriodType, setNewPeriodType] = useState<PeriodType>(PeriodType.Quincenal);
  const [newStartDate, setNewStartDate] = useState('2026-06-01');
  const [newEndDate, setNewEndDate] = useState('2026-06-15');
  const [newPayDate, setNewPayDate] = useState('2026-06-15');

  // Calcula acumulado YTD histórico para un empleado (excluyendo el periodo de borrador actual)
  const calculateYTDGrossPrior = (empId: string, beforePeriodId: string): number => {
    let ytd = 0;
    // Asumiremos un balance de apertura del año estimado de $10,000 para activos fijos
    // para que tengan deducciones de SINOT/FUTA que alcancen los límites dinámicamente.
    // Busquemos en periodos ya aprobados en el mismo año calendario (ej. 2026)
    const approvedPeriods = periods.filter(p => p.status === 'Aprobado' && p.id !== beforePeriodId);
    
    // Sumar acumulados calculados de periodos aprobados
    approvedPeriods.forEach(p => {
      if (p.calculatedRolls && p.calculatedRolls[empId]) {
        ytd += p.calculatedRolls[empId].grossPay;
      }
    });

    // Agregar base estimada para realismo de límites de SINOT/FUTA ($7,000/$9,000)
    const emp = employees.find(e => e.id === empId);
    if (emp) {
      if (emp.rateType === 'SalarioFijo') {
        ytd += 5800; // base supuesta de meses anteriores
      } else if (emp.hourlyRate > 12) {
        ytd += 4850;
      } else {
        ytd += 2150;
      }
    }

    return ytd;
  };

  // Recalcula todos los rolls para el periodo actual en borrador
  const getCalculatedRollsForActivePeriod = (): Record<string, CalculatedRoll> => {
    if (!activePeriod) return {};
    
    // Si ya está aprobado y los tiene estáticos guardados, usarlos directamente
    if (activePeriod.status === 'Aprobado' && activePeriod.calculatedRolls) {
      return activePeriod.calculatedRolls;
    }

    // Si es borrador, calcular en tiempo real para visualización fluida
    const calculated: Record<string, CalculatedRoll> = {};
    const activeEmployees = employees.filter(e => e.active && e.clientId === activeClientId);

    activeEmployees.forEach((emp) => {
      const timecard = activePeriod.timecards[emp.id] || {
        employeeId: emp.id,
        hoursWorked: 0,
        overtimeHours: 0,
        doubletimeHours: 0,
        sickDaysUsed: 0,
        vacationDaysUsed: 0,
        bonuses: 0,
        commissions: 0,
        otherEarnings: 0
      };

      const priorYTD = calculateYTDGrossPrior(emp.id, activePeriod.id);
      calculated[emp.id] = calculateEmployeeRoll(
        emp,
        timecard,
        activePeriod.id,
        activePeriod.periodType,
        DEFAULT_PR_CONFIG,
        priorYTD
      );
    });

    return calculated;
  };

  const calculatedRolls = getCalculatedRollsForActivePeriod();

  // Crea un periodo quincenal/semanal nuevo
  const handleCreatePeriod = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;

    if (!newPeriodName) {
      alert('Por favor, asigne un nombre identificatorio al periodo.');
      return;
    }

    const newPeriod: PayrollPeriod = {
      id: `period-${Date.now()}`,
      clientId: activeClientId,
      name: newPeriodName,
      startDate: newStartDate,
      endDate: newEndDate,
      payDate: newPayDate,
      periodType: newPeriodType,
      status: 'Borrador',
      timecards: {}
    };

    setPeriods((prev) => [...prev, newPeriod]);
    setActivePeriodId(newPeriod.id);
    setIsCreatingPeriod(false);
    
    // Inicializar inputs
    setNewPeriodName('');
  };

  // Aprueba y sella el periodo de nómina actual
  const handleApprovePeriod = () => {
    if (!isAdmin) return;
    if (!activePeriod || activePeriod.status === 'Aprobado') return;

    const message = `¿Está seguro de publicar y APROBAR oficialmente la nómina "${activePeriod.name}"? 
Se actualizarán de forma permanente los saldos acumulados de vacaciones y enfermedad en los expedientes de cada empleado. 
Esta acción cierra el periodo de horas trabajadas y sella los comprobantes de pago.`;

    if (confirm(message)) {
      handleApprovePeriodDirect();
    }
  };

  // Consolida definitivamente la nómina sin alert/confirm de navegador
  const handleApprovePeriodDirect = () => {
    if (!isAdmin) return;
    if (!activePeriod || activePeriod.status === 'Aprobado') return;

    // 1. Calcular el roll final definitivo
    const finalRolls = getCalculatedRollsForActivePeriod();

    // 2. Actualizar balances de licencias de los empleados
    const updatedEmployees = employees.map((emp) => {
      const roll = finalRolls[emp.id];
      if (roll && emp.active) {
        // Nueva fórmula de balance: balance corriente - consumidos + acumulados en este periodo
        let newVacation = emp.vacationBalanceDays - roll.vacationDaysUsed + roll.vacationAccruedDays;
        let newSick = emp.sickBalanceDays - roll.sickDaysUsed + roll.sickAccruedDays;

        return {
          ...emp,
          vacationBalanceDays: Number(Math.max(0, newVacation).toFixed(4)),
          sickBalanceDays: Number(Math.max(0, newSick).toFixed(4)),
        };
      }
      return emp;
    });

    setEmployees(updatedEmployees);

    // 3. Modificar estatus del periodo
    setPeriods((prevPeriods) => {
      return prevPeriods.map((period) => {
        if (period.id !== activePeriod.id) return period;
        return {
          ...period,
          status: 'Aprobado',
          calculatedRolls: finalRolls,
          approvedBy: currentUserRole === Role.Admin ? 'Administrador' : 'Gestor de Cliente',
          approvedDate: new Date().toISOString()
        };
      });
    });

    setIsConfirmingWizardOpen(false);
    setShowApproveConfirmModal(false);
    setShowApproveSuccessModal(true);
  };

  // Sumas consolidadas para el banner del periodo actual
  const sumPayrollTotals = () => {
    let gross = 0;
    let net = 0;
    let eeDeductions = 0;
    let erTaxes = 0;
    let totalCost = 0;

    Object.values(calculatedRolls).forEach((roll) => {
      gross += roll.grossPay;
      net += roll.netPay;
      eeDeductions += roll.totalDeductions_EE;
      erTaxes += roll.totalEmployerTaxes;
      totalCost += roll.totalPeriodEmployerCost;
    });

    return { gross, net, eeDeductions, erTaxes, totalCost };
  };

  const totals = sumPayrollTotals();

  const selectedStubPeriod = selectedStubRoll ? periods.find(p => p.id === selectedStubRoll.periodId) : null;
  const selectedStubTimecard = selectedStubRoll && selectedStubPeriod ? selectedStubPeriod.timecards[selectedStubRoll.employeeId] : null;

  return (
    <div className="space-y-6">
      {/* SECCIÓN CABECERA */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="font-sans font-semibold text-lg text-slate-900">Procesamiento de Nóminas</h2>
          <p className="text-xs text-slate-500 mt-1">
            Gestión de periodos de nómina patronal, cálculo automatizado de tributos de Puerto Rico y generación de comprobantes.
          </p>
        </div>

        {isAdmin && (
          <button
            onClick={openCreatePeriodModal}
            className="bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-4 py-2.5 rounded-lg flex items-center gap-1.5 transition shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Crear Nuevo Periodo
          </button>
        )}
      </div>

      {/* SECCIÓN CONFIGURACIÓN DE LA COMPAÑÍA (ARSIUS) */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 text-slate-100 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="bg-blue-500/20 text-blue-400 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border border-blue-500/30">
              Política de Frecuencias
            </span>
            <span className="text-slate-400 font-mono text-[9px] uppercase tracking-wider">Arsius • Nómina PR</span>
          </div>
          <h3 className="font-semibold text-sm text-white">Frecuencia de Nómina de su Compañía</h3>
          <p className="text-xs text-slate-400 max-w-xl">
            Configure la frecuencia de pago que rige su negocio. Los nuevos periodos se adaptarán a la frecuencia de su preferencia (Semanal, Bisemanal, Quincenal o Mensual).
          </p>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0 w-full md:w-auto">
          {[
            { type: PeriodType.Semanal, label: 'Semanal', desc: '52 pagos/año' },
            { type: PeriodType.Bisemanal, label: 'Bisemanal', desc: '26 pagos/año' },
            { type: PeriodType.Quincenal, label: 'Quincenal', desc: '24 pagos/año' },
            { type: PeriodType.Mensual, label: 'Mensual', desc: '12 pagos/año' },
          ].map((f) => {
            const isSelected = companyFrequency === f.type;
            return (
              <button
                key={f.type}
                type="button"
                onClick={() => handleUpdateCompanyFrequency(f.type)}
                className={`flex-1 md:flex-none px-3.5 py-2.5 rounded-lg border text-left transition text-xs flex flex-col gap-0.5 min-w-[100px] cursor-pointer ${
                  isSelected
                    ? 'bg-blue-600 border-blue-500 text-white shadow-md'
                    : 'bg-slate-800 border-slate-700 hover:bg-slate-700 hover:text-white text-slate-300'
                }`}
              >
                <span className="font-bold">{f.label}</span>
                <span className={`text-[9px] tracking-tight ${isSelected ? 'text-blue-100' : 'text-slate-500'}`}>{f.desc}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* MODAL CREAR PERIODO */}
      {isCreatingPeriod && (
        <div className="bg-slate-100 border border-slate-200 rounded-xl p-5 md:p-6 space-y-4">
          <h3 className="font-semibold text-sm text-slate-900">Configurar Nuevo Periodo de Pago</h3>
          <form onSubmit={handleCreatePeriod} className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
            <div>
              <label className="text-xs font-medium text-slate-500 block mb-1">Nombre Descriptivo</label>
              <input
                type="text"
                required
                value={newPeriodName}
                onChange={(e) => setNewPeriodName(e.target.value)}
                placeholder="Ej: Quincena 1 - Junio 2026"
                className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500 block mb-1">Frecuencia (Fija de la Empresa)</label>
              <select
                disabled
                value={newPeriodType}
                className="w-full text-xs text-slate-800 bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 outline-none cursor-not-allowed opacity-75 font-semibold"
              >
                <option value={PeriodType.Semanal}>Semanal (52/año)</option>
                <option value={PeriodType.Bisemanal}>Bisemanal (26/año)</option>
                <option value={PeriodType.Quincenal}>Quincenal (24/año)</option>
                <option value={PeriodType.Mensual}>Mensual (12/año)</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500 block mb-1">Fecha Inicio</label>
              <input
                type="date"
                required
                value={newStartDate}
                onChange={(e) => setNewStartDate(e.target.value)}
                className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500 block mb-1">Fecha Fin</label>
              <input
                type="date"
                required
                value={newEndDate}
                onChange={(e) => setNewEndDate(e.target.value)}
                className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500 block mb-1">Fecha Pago</label>
              <input
                type="date"
                required
                value={newPayDate}
                onChange={(e) => setNewPayDate(e.target.value)}
                className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none"
              />
            </div>
            <div className="md:col-span-5 flex justify-end gap-2 border-t border-slate-200/50 pt-3 mt-1">
              <button
                type="button"
                onClick={() => setIsCreatingPeriod(false)}
                className="bg-white border text-slate-700 text-xs px-4 py-2 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-5 py-2 rounded-lg cursor-pointer"
              >
                Registrar Periodo
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SELECCIÓN DE PERIODO ACTIVO DESDE LISTA */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-4 flex flex-wrap items-center gap-3 shadow-sm">
        <span className="text-xs font-medium text-slate-500 flex items-center gap-1.5 mr-2">
          <History className="w-4 h-4 text-slate-400" />
          Seleccione Nómina de Trabajo:
        </span>
        <div className="flex flex-wrap gap-2">
          {periods.map((p) => {
            const isActive = activePeriod && activePeriod.id === p.id;
            return (
              <button
                key={p.id}
                onClick={() => setActivePeriodId(p.id)}
                className={`text-xs px-3 py-1.5 rounded-lg font-medium transition cursor-pointer flex items-center gap-1 border ${
                  isActive
                    ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200/60'
                }`}
              >
                {p.name}
                <span className={`w-1.5 h-1.5 rounded-full inline-block ${
                  p.status === 'Aprobado' ? 'bg-indigo-300' : 'bg-amber-400 animate-pulse'
                }`}></span>
              </button>
            );
          })}
        </div>
      </div>

      {activePeriod && (
        <>
          {/* BANNER TOTALES DE NÓMINA SELECCIONADA */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="bg-white border border-slate-100 p-3.5 rounded-xl text-center shadow-sm">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Bruto del Periodo</span>
              <p className="font-mono text-lg font-bold text-slate-800 mt-1">${totals.gross.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
            </div>
            <div className="bg-white border border-slate-100 p-3.5 rounded-xl text-center shadow-sm">
              <span className="text-[10px] uppercase font-bold tracking-wider text-indigo-400">Deducciones Empleado</span>
              <p className="font-mono text-lg font-bold text-indigo-600 mt-1">-${totals.eeDeductions.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
            </div>
            <div className="bg-white border border-slate-100 p-3.5 rounded-xl text-center shadow-sm">
              <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-400">Neto Total a Pagar</span>
              <p className="font-mono text-lg font-bold text-emerald-700 mt-1">${totals.net.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
            </div>
            <div className="bg-white border border-slate-100 p-3.5 rounded-xl text-center shadow-sm">
              <span className="text-[10px] uppercase font-bold tracking-wider text-amber-500">Impuestos Patronales</span>
              <p className="font-mono text-lg font-bold text-amber-700 mt-1">${totals.erTaxes.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
            </div>
            <div className="bg-slate-900 text-white p-3.5 rounded-xl text-center col-span-2 md:col-span-1 shadow-sm">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-300">Costo Total Patrono</span>
              <p className="font-mono text-lg font-bold text-blue-400 mt-1">${totals.totalCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
            </div>
          </div>

          {/* DETALLES DE CÁLCULO Y LISTA DE PAGOS */}
          <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-sm">
            <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <span className="font-semibold text-xs text-slate-700 block">
                  Cálculos Detallados de Ley - {activePeriod.name}
                </span>
                <span className="text-[10px] text-slate-400">
                  {activePeriod.status === 'Borrador' 
                    ? 'Vista previa de cálculos instantáneos listos para aprobación' 
                    : `Cerrado y aprobado por ${activePeriod.approvedBy} el ${new Date(activePeriod.approvedDate || '').toLocaleDateString()}`
                  }
                </span>
              </div>

              <div className="flex flex-wrap gap-2 items-center">
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={handleOpenEditPeriod}
                      className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs px-3 py-1.5 rounded-lg flex items-center gap-1 transition shadow-sm cursor-pointer"
                      title="Editar Detalles de la Nómina"
                    >
                      <Edit className="w-3.5 h-3.5 text-slate-500" />
                      Editar Detalles
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePeriod(activePeriod)}
                      className="bg-red-50 hover:bg-red-100 border border-red-200 text-red-600 font-semibold text-xs px-3 py-1.5 rounded-lg flex items-center gap-1 transition shadow-sm cursor-pointer"
                      title="Eliminar Nómina"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Eliminar
                    </button>
                  </>
                )}

                {activePeriod.status === 'Borrador' && isAdmin && (
                  <button
                    type="button"
                    onClick={openConfirmingWizard}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs px-4 py-2.5 rounded-lg flex items-center gap-1.5 shrink-0 transition shadow-sm cursor-pointer hover:scale-[1.01] active:scale-[0.99]"
                  >
                    <Play className="w-4 h-4 text-emerald-100 shrink-0" />
                    Preparar y Aprobar Nómina...
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[1000px]">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="p-3">Empleado</th>
                    <th className="p-3 text-right">Sueldo Bruto</th>
                    <th className="p-3 text-center">FICA SS (6.2%)</th>
                    <th className="p-3 text-center">FICA Medicare (1.45%)</th>
                    <th className="p-3 text-center">SINOT (0.3%)</th>
                    <th className="p-3 text-center">Choferil (EE)</th>
                    <th className="p-3 text-center">Hacienda PR</th>
                    <th className="p-3 text-right text-emerald-700 font-bold">Pago Neto</th>
                    <th className="p-3 text-right text-slate-600">Costo ER</th>
                    <th className="p-3 text-right">Comprobante</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {Object.keys(calculatedRolls).length === 0 ? (
                    <tr>
                      <td colSpan={10} className="p-8 text-center text-slate-400 font-mono">
                        No hay tarjetas de tiempo ni empleados ingresados para calcular en esta nómina.
                      </td>
                    </tr>
                  ) : (
                    Object.values(calculatedRolls).map((roll) => {
                      return (
                        <tr key={roll.employeeId} className="hover:bg-slate-50/50 transition font-mono">
                          <td className="p-3 text-left font-sans text-slate-800 font-medium">
                            {roll.employeeName}
                          </td>
                          <td className="p-3 text-right font-bold text-slate-800">
                            ${roll.grossPay.toFixed(2)}
                          </td>
                          <td className="p-3 text-center text-slate-600">
                            ${roll.ficaSS_EE.toFixed(2)}
                          </td>
                          <td className="p-3 text-center text-slate-600">
                            ${roll.ficaMed_EE.toFixed(2)}
                          </td>
                          <td className="p-3 text-center text-slate-600">
                            ${roll.sinot_EE.toFixed(2)}
                          </td>
                          <td className="p-3 text-center text-slate-600">
                            ${roll.choferil_EE.toFixed(2)}
                          </td>
                          <td className="p-3 text-center text-rose-700 font-medium">
                            ${roll.prTax_EE.toFixed(2)}
                          </td>
                          <td className="p-3 text-right text-emerald-700 font-bold text-sm bg-emerald-50/20">
                            ${roll.netPay.toFixed(2)}
                          </td>
                          <td className="p-3 text-right text-slate-500 text-[11px]">
                            ${roll.totalPeriodEmployerCost.toFixed(2)}
                          </td>
                          <td className="p-3 text-right font-sans">
                            <button
                              onClick={() => setSelectedStubRoll(roll)}
                              className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-semibold border border-blue-100 hover:bg-blue-50 px-2.5 py-1 rounded transition cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              Ver Talonario
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* COMPROBANTE DE PAGO (TALONARIO / DETALLE MODAL) */}
      {selectedStubRoll && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white w-full max-w-2xl rounded-2xl shadow-xl overflow-hidden flex flex-col my-8 max-h-[90vh]">
            
            {/* Cabecera del Talonario */}
            <div className="bg-slate-900 px-6 py-5 text-white flex justify-between items-center shrink-0">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Comprobante de Pago Oficial</span>
                <h4 className="font-semibold text-sm font-sans mt-0.5">Talonario de Salario Neto</h4>
              </div>
              <button
                onClick={() => setSelectedStubRoll(null)}
                className="text-slate-400 hover:text-white font-semibold text-xl cursor-pointer"
              >
                &times;
              </button>
            </div>

            {/* Cuerpo Impresor */}
            <div id="print-area" className="p-6 overflow-y-auto space-y-6 text-slate-800">
              
              {/* Información Patronal */}
              <div className="flex justify-between border-b border-slate-200 pb-4 items-start">
                <div className="space-y-2">
                  <ArsiusLogo variant="horizontal" size="sm" />
                  <div className="space-y-0.5 mt-2">
                    <h5 className="font-bold text-xs uppercase text-slate-900 font-sans">{activeClient.name}</h5>
                    <p className="text-[10px] text-slate-500">San Juan, Puerto Rico • Tel: {activeClient.phone}</p>
                    <p className="text-[10px] text-slate-500">NPI Federal Patronal: {activeClient.ein}</p>
                  </div>
                </div>
                <div className="text-right space-y-0.5 font-mono text-[10px] text-slate-600">
                  <span className="block font-semibold font-sans text-[11px] text-slate-900">Periodo ID: {selectedStubRoll.periodId}</span>
                  <span>Desde: {activePeriod?.startDate}</span><br />
                  <span>Hasta: {activePeriod?.endDate}</span><br />
                  <span>Día de Pago: <strong>{activePeriod?.payDate}</strong></span>
                </div>
              </div>

              {/* Información Empleado */}
              <div className="bg-slate-50 p-4 rounded-xl grid grid-cols-2 gap-4 text-xs">
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Empleado</span>
                  <span className="font-bold text-sm text-slate-900">{selectedStubRoll.employeeName}</span>
                  <p className="font-mono text-slate-500">
                    Seguro Social: {(() => {
                      const emp = employees.find(e => e.id === selectedStubRoll.employeeId);
                      if (!emp?.ssnLast4) return '***-**-XXXX';
                      const clean = emp.ssnLast4.replace(/\D/g, '');
                      if (clean.length === 9) {
                        return `${clean.slice(0, 3)}-${clean.slice(3, 5)}-${clean.slice(5)}`;
                      }
                      return `***-**-${emp.ssnLast4}`;
                    })()}
                  </p>
                </div>
                <div className="space-y-1 text-right">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Estructura del Puesto</span>
                  <span className="font-semibold text-slate-700 block">{selectedStubRoll.employeeType} ({selectedStubRoll.rateType === 'PorHora' ? 'Por hora' : 'Salariado'})</span>
                  <p className="text-slate-500 font-mono text-[11px]">Tarifa regular: ${selectedStubRoll.baseRate.toFixed(2)}/h</p>
                </div>
              </div>

              {/* Tabla de Desglose de Ganancias e Impuestos */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                
                {/* Ingresos / Devengados */}
                <div className="space-y-3">
                  <h6 className="font-bold text-xs text-slate-900 border-b border-slate-100 pb-1 flex items-center justify-between">
                    <span>Devengados (Earnings)</span>
                    <span className="font-mono text-[11px] font-normal text-slate-400">Conceptos & Horas</span>
                  </h6>
                  <div className="space-y-2 font-mono text-[11px]">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200/60 font-sans text-[10px] uppercase text-slate-400 tracking-wider">
                            <th className="pb-1.5 font-semibold text-slate-500">Concepto</th>
                            <th className="pb-1.5 text-center font-semibold text-slate-500">Horas/Cant</th>
                            <th className="pb-1.5 text-right font-semibold text-slate-500">Tarifa</th>
                            <th className="pb-1.5 text-right font-semibold text-slate-500">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-600 font-mono text-[11px]">
                          {/* Salario Ordinario / Horas Regulares */}
                          {(selectedStubRoll.regularEarnings > 0 || selectedStubRoll.rateType === 'PorHora') && (
                            <tr>
                              <td className="py-2 pr-2 text-slate-800 font-sans font-medium text-xs">
                                {selectedStubRoll.rateType === 'PorHora' ? 'Horas Regulares' : 'Salario Ordinario'}
                              </td>
                              <td className="py-2 text-center">
                                {selectedStubRoll.rateType === 'PorHora' 
                                  ? `${selectedStubTimecard?.hoursWorked ?? 0} hrs` 
                                  : `${selectedStubTimecard?.hoursWorked ?? 0} hrs`}
                              </td>
                              <td className="py-2 text-right text-slate-500">
                                {selectedStubRoll.rateType === 'PorHora' 
                                  ? `$${selectedStubRoll.baseRate.toFixed(2)}/hr` 
                                  : 'Fijo'}
                              </td>
                              <td className="py-2 text-right font-semibold text-slate-900">
                                ${selectedStubRoll.regularEarnings.toFixed(2)}
                              </td>
                            </tr>
                          )}

                          {/* Horas Extraordinarias (1.5x) */}
                          {selectedStubRoll.overtimeEarnings > 0 && (
                            <tr>
                              <td className="py-2 pr-2 text-slate-800 font-sans font-medium text-xs">Horas Extra (1.5x)</td>
                              <td className="py-2 text-center">
                                {selectedStubTimecard?.overtimeHours ?? 0} hrs
                              </td>
                              <td className="py-2 text-right text-slate-500">
                                ${(selectedStubRoll.baseRate * 1.5).toFixed(2)}/hr
                              </td>
                              <td className="py-2 text-right font-semibold text-slate-900">
                                ${selectedStubRoll.overtimeEarnings.toFixed(2)}
                              </td>
                            </tr>
                          )}

                          {/* Horas Dobles (2.0x) */}
                          {selectedStubRoll.doubletimeEarnings > 0 && (
                            <tr>
                              <td className="py-2 pr-2 text-slate-800 font-sans font-medium text-xs">Horas Dobles (2.0x)</td>
                              <td className="py-2 text-center">
                                {selectedStubTimecard?.doubletimeHours ?? 0} hrs
                              </td>
                              <td className="py-2 text-right text-slate-500">
                                ${(selectedStubRoll.baseRate * 2.0).toFixed(2)}/hr
                              </td>
                              <td className="py-2 text-right font-semibold text-slate-900">
                                ${selectedStubRoll.doubletimeEarnings.toFixed(2)}
                              </td>
                            </tr>
                          )}

                          {/* Vacaciones */}
                          {selectedStubRoll.licenciaVacacionesEarnings > 0 && (
                            <tr>
                              <td className="py-2 pr-2 text-indigo-700 font-sans font-medium text-xs">Vacaciones Usadas</td>
                              <td className="py-2 text-center text-indigo-600">
                                {selectedStubTimecard?.vacationDaysUsed ?? 0} días
                              </td>
                              <td className="py-2 text-right text-indigo-500">
                                {selectedStubRoll.rateType === 'PorHora' 
                                  ? `$${selectedStubRoll.baseRate.toFixed(2)}/hr` 
                                  : 'Fijo'}
                              </td>
                              <td className="py-2 text-right font-semibold text-indigo-900">
                                ${selectedStubRoll.licenciaVacacionesEarnings.toFixed(2)}
                              </td>
                            </tr>
                          )}

                          {/* Enfermedad */}
                          {selectedStubRoll.licenciaEnfermedadEarnings > 0 && (
                            <tr>
                              <td className="py-2 pr-2 text-emerald-700 font-sans font-medium text-xs">Enfermedad Usadas</td>
                              <td className="py-2 text-center text-emerald-600">
                                {selectedStubTimecard?.sickDaysUsed ?? 0} días
                              </td>
                              <td className="py-2 text-right text-emerald-500">
                                {selectedStubRoll.rateType === 'PorHora' 
                                  ? `$${selectedStubRoll.baseRate.toFixed(2)}/hr` 
                                  : 'Fijo'}
                              </td>
                              <td className="py-2 text-right font-semibold text-emerald-900">
                                ${selectedStubRoll.licenciaEnfermedadEarnings.toFixed(2)}
                              </td>
                            </tr>
                          )}

                          {/* Comisiones */}
                          {selectedStubRoll.commissions > 0 && (
                            <tr>
                              <td className="py-2 pr-2 text-slate-800 font-sans font-medium text-xs">Comisiones</td>
                              <td className="py-2 text-center text-slate-400">-</td>
                              <td className="py-2 text-right text-slate-500">Variable</td>
                              <td className="py-2 text-right font-semibold text-slate-900">
                                ${selectedStubRoll.commissions.toFixed(2)}
                              </td>
                            </tr>
                          )}

                          {/* Bonos */}
                          {selectedStubRoll.bonuses > 0 && (
                            <tr>
                              <td className="py-2 pr-2 text-slate-800 font-sans font-medium text-xs">Bonos</td>
                              <td className="py-2 text-center text-slate-400">-</td>
                              <td className="py-2 text-right text-slate-500">Bono</td>
                              <td className="py-2 text-right font-semibold text-slate-900">
                                ${selectedStubRoll.bonuses.toFixed(2)}
                              </td>
                            </tr>
                          )}

                          {/* Otros Ingresos */}
                          {selectedStubRoll.otherEarnings > 0 && (
                            <tr>
                              <td className="py-2 pr-2 text-slate-800 font-sans font-medium text-xs">Otros Ingresos</td>
                              <td className="py-2 text-center text-slate-400">-</td>
                              <td className="py-2 text-right text-slate-500">Adicional</td>
                              <td className="py-2 text-right font-semibold text-slate-900">
                                ${selectedStubRoll.otherEarnings.toFixed(2)}
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                    
                    <div className="flex justify-between font-bold border-t border-slate-200 pt-2 text-slate-900 font-sans text-xs">
                      <span>Total Bruto:</span>
                      <span>${selectedStubRoll.grossPay.toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                {/* Retenciones / Deducciones de Ley */}
                <div className="space-y-3">
                  <h6 className="font-bold text-xs text-slate-900 border-b border-slate-100 pb-1 flex items-center justify-between">
                    <span>Retenciones de Ley (PR)</span>
                    <span className="font-mono text-[11px] font-normal text-slate-400">Tasas</span>
                  </h6>
                  <div className="space-y-2 font-mono text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Social Security (6.20%):</span>
                      <span>${selectedStubRoll.ficaSS_EE.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Med. (1.45%):</span>
                      <span>${selectedStubRoll.ficaMed_EE.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Disability SINOT (0.3%):</span>
                      <span>${selectedStubRoll.sinot_EE.toFixed(2)}</span>
                    </div>
                    {selectedStubRoll.choferil_EE > 0 && (
                      <div className="flex justify-between">
                        <span className="text-slate-500">Choferil (Fijo):</span>
                        <span>${selectedStubRoll.choferil_EE.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-rose-700">
                      <span className="font-medium text-rose-600">Contribución Hacienda Retenida:</span>
                      <span className="font-bold">${selectedStubRoll.prTax_EE.toFixed(2)}</span>
                    </div>

                    <div className="flex justify-between font-bold border-t border-slate-200 pt-1 text-slate-900 font-sans text-xs">
                      <span>Total Deducciones:</span>
                      <span>-${selectedStubRoll.totalDeductions_EE.toFixed(2)}</span>
                    </div>
                  </div>
                </div>

              </div>

              {/* NETO PAGO DESTACADO */}
              <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 flex justify-between items-center">
                <div>
                  <span className="text-[10px] uppercase font-bold text-emerald-800 tracking-wider block font-sans">Pago Neto Recibido</span>
                  <span className="text-xs text-slate-400 block font-normal text-slate-500">
                    Sueldo Bruto menos retenciones fiscales y seguro local.
                  </span>
                </div>
                <div className="text-right font-mono text-emerald-900">
                  <span className="text-2xl font-bold font-sans">${selectedStubRoll.netPay.toFixed(2)}</span>
                  <span className="block text-[10px] font-semibold text-emerald-700 uppercase font-sans mt-0.5">DÓLARES (USD)</span>
                </div>
              </div>

              {/* INFORMACIÓN DE LICENCIAS E INTEGRACIÓN */}
              <div className="border-t border-slate-100 pt-4 grid grid-cols-2 gap-4 text-[10px] text-slate-500 font-mono">
                <div>
                  <h6 className="font-semibold text-xs text-slate-700 uppercase mb-1 font-sans">Acumulación de Licencias de este Periodo</h6>
                  {selectedStubRoll.qualifiedForAccrual ? (
                    <div className="space-y-0.5">
                      <span className="text-emerald-600 font-bold block">✓ Cumplió con el requisito de 115 horas mensuales</span>
                      <span>Vacaciones acumuladas: +{selectedStubRoll.vacationAccruedDays.toFixed(3)} días</span><br />
                      <span>Enfermedad acumulada: +{selectedStubRoll.sickAccruedDays.toFixed(3)} días</span>
                    </div>
                  ) : (
                    <span className="text-red-500 font-semibold block">✘ No cumplió el mínimo de 115 horas para acumular</span>
                  )}
                  {selectedStubRoll.vacationDaysUsed > 0 && (
                    <span className="block text-indigo-700 mt-1">Vacaciones tomadas en periodo: -{selectedStubRoll.vacationDaysUsed} días</span>
                  )}
                  {selectedStubRoll.sickDaysUsed > 0 && (
                    <span className="block text-emerald-700 mt-1">Enfermedad tomadas en periodo: -{selectedStubRoll.sickDaysUsed} días</span>
                  )}
                </div>

                <div className="text-right flex flex-col justify-end space-y-1 text-slate-400">
                  <p>Firma del Patrono Autorizado: _____________________</p>
                  <p>Firma del Empleado Conforme: _____________________</p>
                  <p className="text-[9px]">Generado electrónicamente por Arsius - Sistema de Nómina PR.</p>
                </div>
              </div>

            </div>

            {/* Acciones de Impresión */}
            <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex flex-col sm:flex-row gap-3 justify-between items-stretch sm:items-center shrink-0">
              <span className="text-slate-500 text-[11px] self-center max-w-xs text-center sm:text-left">
                ¿Problemas imprimiendo? Descargue el **PDF** oficial para guardarlo e imprimirlo sin restricciones de navegador.
              </span>
              <div className="flex flex-wrap gap-2 justify-end">
                <button
                  type="button"
                  disabled={isGeneratingPDF}
                  onClick={() => handleExportPDF(selectedStubRoll)}
                  className={`font-semibold text-xs px-4 py-2 rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    isGeneratingPDF
                      ? 'bg-emerald-100 text-emerald-600 border border-emerald-200 cursor-not-allowed'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                  }`}
                >
                  <Download className="w-3.5 h-3.5" />
                  {isGeneratingPDF ? 'Generando PDF...' : 'Descargar PDF'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const style = document.createElement('style');
                    style.id = 'print-style-override';
                    style.innerHTML = `
                      @media print {
                        body {
                          background-color: white !important;
                          color: black !important;
                        }
                        body * {
                          visibility: hidden !important;
                        }
                        #print-area, #print-area * {
                          visibility: visible !important;
                          -webkit-print-color-adjust: exact !important;
                          print-color-adjust: exact !important;
                        }
                        #print-area {
                          position: absolute !important;
                          left: 0 !important;
                          top: 0 !important;
                          width: 100% !important;
                          height: auto !important;
                          max-height: none !important;
                          overflow: visible !important;
                          padding: 1.5rem !important;
                          margin: 0 !important;
                          background: white !important;
                        }
                        .grid {
                          display: grid !important;
                        }
                        .grid-cols-2 {
                          grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
                        }
                        .md\\:grid-cols-2 {
                          grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
                        }
                      }
                    `;
                    document.head.appendChild(style);
                    window.focus();
                    window.print();
                    setTimeout(() => {
                      style.remove();
                    }, 1500);
                  }}
                  className="bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs px-4 py-2 rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Imprimir Comprobante
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedStubRoll(null)}
                  className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-medium text-xs px-4 py-2 rounded-lg cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>

          </div>
        </div>
      )}
 
      {/* MODAL EDITAR DETALLES DE PERIODO DE NÓMINA */}
      {isEditingPeriod && activePeriod && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full border border-slate-100/90 overflow-hidden animate-in fade-in zoom-in duration-200">
            {/* Cabecera del modal */}
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Edit className="w-5 h-5 text-blue-400" />
                <h3 className="font-sans font-semibold text-sm">Editar Detalles de la Nómina</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsEditingPeriod(false)}
                className="text-slate-400 hover:text-white font-bold text-lg p-1 cursor-pointer"
              >
                &times;
              </button>
            </div>

            {/* Contenido / Formulario */}
            <form onSubmit={handleSaveEditPeriod} className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 block">Nombre Descriptivo / Identificador</label>
                <input
                  type="text"
                  required
                  value={editPeriodName}
                  onChange={(e) => setEditPeriodName(e.target.value)}
                  placeholder="Ej: Quincena 1 - Junio 2026"
                  className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2.5 outline-none focus:border-blue-500 transition"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-600 block">Fecha Inicio</label>
                  <input
                    type="date"
                    required
                    value={editStartDate}
                    onChange={(e) => setEditStartDate(e.target.value)}
                    className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2.5 outline-none focus:border-blue-500 transition"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-600 block">Fecha Fin</label>
                  <input
                    type="date"
                    required
                    value={editEndDate}
                    onChange={(e) => setEditEndDate(e.target.value)}
                    className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2.5 outline-none focus:border-blue-500 transition"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 block">Fecha de Pago</label>
                <input
                  type="date"
                  required
                  value={editPayDate}
                  onChange={(e) => setEditPayDate(e.target.value)}
                  className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2.5 outline-none focus:border-blue-500 transition"
                />
              </div>

              <div className="bg-slate-50 border border-slate-100 rounded-lg p-3 text-[11px] text-slate-500 space-y-1">
                <p className="font-semibold text-slate-700 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500 inline-block"></span>
                  Nota sobre la edición:
                </p>
                <p>
                  Para periodos en <strong className="text-indigo-600 font-semibold">Aprobado</strong>, modificar las fechas o nombres no alterará los balances previos, pero sí actualizará la concordancia en los informes de cumplimiento y el archivo histórico del patrono.
                </p>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 mt-6">
                <button
                  type="button"
                  onClick={() => setIsEditingPeriod(false)}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-xs px-4 py-2 rounded-lg cursor-pointer transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-5 py-2 rounded-lg cursor-pointer transition shadow-sm"
                >
                  Guardar Cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ASISTENTE INTERACTIVO DE PREPARACIÓN Y VALIDACIÓN DE NÓMINAS ANTES DE APROBAR */}
      {isConfirmingWizardOpen && activePeriod && (
        <div className="fixed inset-0 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden flex flex-col my-8 max-h-[92vh] border border-slate-100/70 animate-in fade-in zoom-in-95 duration-250">
            
            {/* Cabecera del Wizard */}
            <div className="bg-slate-900 px-6 py-5 text-white flex justify-between items-center shrink-0 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-lg flex items-center justify-center shrink-0">
                  <Play className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold tracking-widest text-emerald-400 block font-mono">Paso Final: Preparación de Nómina</span>
                  <h4 className="font-semibold text-sm font-sans mt-0.5">Asistente de Validación de Horas y Licencias</h4>
                </div>
              </div>
              <button
                onClick={() => setIsConfirmingWizardOpen(false)}
                className="text-slate-400 hover:text-white font-semibold text-xl cursor-pointer p-1.5 hover:bg-slate-800 rounded-lg transition"
              >
                &times;
              </button>
            </div>

            {/* Panel Principal */}
            <div className="flex flex-1 overflow-hidden h-[60vh] min-h-[440px] flex-col md:flex-row divide-y md:divide-y-0 md:divide-x divide-slate-100">
              
              {/* Sección Izquierda: Lista de Empleados */}
              <div className="w-full md:w-1/3 flex flex-col bg-slate-50/70 shrink-0 overflow-y-auto">
                <div className="p-3 bg-slate-100/60 border-b border-slate-100 shrink-0 flex justify-between items-center">
                  <span className="text-xs font-bold text-slate-800">Estructura del Personal</span>
                  <span className="text-[10px] font-mono text-slate-500">
                    {Object.values(wizardVerifiedEmployees).filter(Boolean).length} de {employees.filter(e => e.active && e.clientId === activeClientId).length} validados
                  </span>
                </div>
                
                <div className="divide-y divide-slate-100 overflow-y-auto flex-1">
                  {employees.filter(e => e.active && e.clientId === activeClientId).map((emp) => {
                    const isSelected = wizardSelectedEmployeeId === emp.id;
                    const isVerified = wizardVerifiedEmployees[emp.id];
                    const card = activePeriod.timecards[emp.id] || { hoursWorked: 0, overtimeHours: 0 };
                    
                    return (
                      <button
                        key={emp.id}
                        type="button"
                        onClick={() => setWizardSelectedEmployeeId(emp.id)}
                        className={`w-full text-left p-3 flex items-center justify-between gap-3 transition cursor-pointer ${
                          isSelected 
                            ? 'bg-blue-50/80 border-l-4 border-blue-600' 
                            : 'hover:bg-slate-100/40'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                            isVerified ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                          }`}>
                            {isVerified ? <Check className="w-4 h-4 font-extrabold" /> : `${emp.name[0]}${emp.lastName[0]}`}
                          </div>
                          <div className="min-w-0">
                            <span className="text-xs font-bold text-slate-800 block truncate leading-tight">
                              {emp.name} {emp.lastName}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">
                              Reg: {card.hoursWorked}h • OT: {card.overtimeHours}h
                            </span>
                          </div>
                        </div>

                        {/* Indicador Verificado */}
                        <div>
                          {isVerified ? (
                            <span className="bg-emerald-50 text-emerald-700 text-[10px] font-bold px-2 py-0.5 rounded border border-emerald-100 shrink-0 select-none">
                              Listo
                            </span>
                          ) : (
                            <span className="bg-amber-50 text-amber-600 text-[10px] font-bold px-2 py-0.5 rounded border border-amber-100 shrink-0 select-none">
                              Pendiente
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sección Derecha: Editor de Parámetros del Empleado */}
              <div className="flex-1 flex flex-col bg-white overflow-y-auto">
                {(() => {
                  const wizardActiveCompEmployees = employees.filter(e => e.active && e.clientId === activeClientId);
                  const selectedEmp = wizardActiveCompEmployees.find(e => e.id === wizardSelectedEmployeeId);
                  
                  if (!selectedEmp) {
                    return (
                      <div className="flex-1 flex flex-col items-center justify-center text-slate-400 p-8 font-mono text-center">
                        <User className="w-12 h-12 text-slate-200 mb-2" />
                        Seleccione un empleado de la lista para preparar sus horas.
                      </div>
                    );
                  }

                  const roll = calculateEmployeeRoll(
                    selectedEmp,
                    activePeriod.timecards[selectedEmp.id] || {
                      employeeId: selectedEmp.id,
                      hoursWorked: 0,
                      overtimeHours: 0,
                      doubletimeHours: 0,
                      sickDaysUsed: 0,
                      vacationDaysUsed: 0,
                      bonuses: 0,
                      commissions: 0,
                      otherEarnings: 0
                    },
                    activePeriod.id,
                    activePeriod.periodType,
                    DEFAULT_PR_CONFIG,
                    0
                  );

                  const timecard = activePeriod.timecards[selectedEmp.id] || {
                    employeeId: selectedEmp.id,
                    hoursWorked: 0,
                    overtimeHours: 0,
                    doubletimeHours: 0,
                    sickDaysUsed: 0,
                    vacationDaysUsed: 0,
                    bonuses: 0,
                    commissions: 0,
                    otherEarnings: 0
                  };

                  const isVerified = wizardVerifiedEmployees[selectedEmp.id];

                  // Buscar índice para controles de navegación
                  const currentIndex = wizardActiveCompEmployees.findIndex(e => e.id === selectedEmp.id);
                  const hasPrev = currentIndex > 0;
                  const hasNext = currentIndex < wizardActiveCompEmployees.length - 1;

                  return (
                    <div className="p-6 flex-1 flex flex-col justify-between space-y-6">
                      
                      {/* Cabecera sección */}
                      <div className="flex justify-between items-start border-b border-slate-100 pb-3">
                        <div className="space-y-0.5">
                          <span className="text-[10px] uppercase tracking-wide font-extrabold text-blue-600 block">Personal bajo revisión</span>
                          <h4 className="font-bold text-sm text-slate-900">{selectedEmp.name} {selectedEmp.lastName}</h4>
                          <span className="text-xs text-slate-500 font-mono">
                            Tipo: {selectedEmp.employeeType} | {selectedEmp.rateType === 'SalarioFijo' ? `Asalariado Fijo ($${selectedEmp.monthlySalary}/mes)` : `Por Hora ($${selectedEmp.hourlyRate.toFixed(2)}/hr)`}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] uppercase font-bold text-slate-400 block font-sans">Retención Hacienda</span>
                          <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${selectedEmp.exemptPRTax ? 'bg-amber-50 text-amber-700 border border-amber-100' : 'bg-slate-100 text-slate-600'}`}>
                            {selectedEmp.exemptPRTax ? 'Exento de Contribución' : 'Tributa Estándar'}
                          </span>
                        </div>
                      </div>

                      {/* Campos del Formulario de la Nómina */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        
                        {/* Horas Regulares */}
                        <div className="bg-slate-50 border border-slate-200/60 rounded-xl p-3.5 space-y-1">
                          <label className="text-xs font-extrabold text-slate-700 flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            Horas Regulares
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            value={timecard.hoursWorked || ''}
                            onChange={(e) => handleWizardTimecardChange(selectedEmp.id, 'hoursWorked', Math.max(0, parseFloat(e.target.value) || 0))}
                            placeholder="Ingrese horas"
                            className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-100"
                          />
                          <span className="text-[10px] text-slate-400 block">Normalmente 80 horas quincenales.</span>
                        </div>

                        {/* Horas Overtime al 1.5x */}
                        <div className="bg-blue-50/40 border border-blue-100/80 rounded-xl p-3.5 space-y-1">
                          <label className="text-xs font-extrabold text-blue-900 flex items-center gap-1">
                            <TrendingUp className="w-3.5 h-3.5 text-blue-500" />
                            Overtime Extra (Tiempo y Medio 1.5x)
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            value={timecard.overtimeHours || ''}
                            onChange={(e) => handleWizardTimecardChange(selectedEmp.id, 'overtimeHours', Math.max(0, parseFloat(e.target.value) || 0))}
                            placeholder="Ingrese horas extras"
                            className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-blue-900 outline-none focus:border-blue-500"
                          />
                          <span className="text-[10px] text-blue-700/80 block font-medium">Se multiplicarán a 1.5x de sobretiempo de ley.</span>
                        </div>

                        {/* Vacaciones Utilizadas */}
                        <div className="bg-slate-50 border border-slate-200/60 rounded-xl p-3.5 space-y-1">
                          <label className="text-xs font-extrabold text-slate-700 flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                            Vacaciones Pautadas (Días usado en este periodo)
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            value={timecard.vacationDaysUsed || ''}
                            onChange={(e) => handleWizardTimecardChange(selectedEmp.id, 'vacationDaysUsed', Math.max(0, parseFloat(e.target.value) || 0))}
                            placeholder="0"
                            className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold outline-none focus:border-blue-500"
                          />
                          <span className="text-[10px] text-slate-550 block">
                            Saldo Disponible: <strong>{selectedEmp.vacationBalanceDays.toFixed(1)} días</strong>
                          </span>
                        </div>

                        {/* Enfermedad Utilizada */}
                        <div className="bg-slate-50 border border-slate-200/60 rounded-xl p-3.5 space-y-1">
                          <label className="text-xs font-extrabold text-slate-700 flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-emerald-500" />
                            Enfermedad Justificada (Días usado en este periodo)
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            value={timecard.sickDaysUsed || ''}
                            onChange={(e) => handleWizardTimecardChange(selectedEmp.id, 'sickDaysUsed', Math.max(0, parseFloat(e.target.value) || 0))}
                            placeholder="0"
                            className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold outline-none focus:border-blue-500"
                          />
                          <span className="text-[10px] text-slate-550 block">
                            Saldo Disponible: <strong>{selectedEmp.sickBalanceDays.toFixed(1)} días</strong>
                          </span>
                        </div>

                        {/* Comisiones y Bonos */}
                        <div className="bg-slate-50 border border-slate-200/60 rounded-xl p-3 bg-slate-50/50 md:col-span-2 grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-[11px] font-bold text-slate-600 block mb-1">Comisiones Extra ($)</label>
                            <input
                              type="number"
                              min="0"
                              value={timecard.commissions || ''}
                              onChange={(e) => handleWizardTimecardChange(selectedEmp.id, 'commissions', Math.max(0, parseFloat(e.target.value) || 0))}
                              placeholder="0.00"
                              className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs outline-none focus:border-blue-400"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] font-bold text-slate-600 block mb-1">Bonos Especiales ($)</label>
                            <input
                              type="number"
                              min="0"
                              value={timecard.bonuses || ''}
                              onChange={(e) => handleWizardTimecardChange(selectedEmp.id, 'bonuses', Math.max(0, parseFloat(e.target.value) || 0))}
                              placeholder="0.00"
                              className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs outline-none focus:border-blue-400"
                            />
                          </div>
                        </div>

                      </div>

                      {/* Estimador de Cálculo en Vivo (Feedback de ingresos y deducciones) */}
                      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 text-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                        <div className="space-y-1.5 min-w-[200px]">
                          <span className="text-[9px] bg-slate-800 border border-slate-700 text-slate-300 font-bold uppercase px-2 py-0.5 rounded">
                            Refresco Instantáneo de Ley
                          </span>
                          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] font-mono text-slate-400">
                            <span>Ingreso Bruto de Periodo:</span>
                            <span className="text-right text-slate-200 font-bold">${roll.grossPay.toFixed(2)}</span>
                            {roll.overtimeEarnings > 0 && (
                              <>
                                <span>OT @ 1.5x (Tiempo y Medio):</span>
                                <span className="text-right text-blue-400 font-bold">${roll.overtimeEarnings.toFixed(2)}</span>
                              </>
                            )}
                            <span>Retenciones Estimadas:</span>
                            <span className="text-right text-rose-450">-${roll.totalDeductions_EE.toFixed(2)}</span>
                          </div>
                        </div>

                        <div className="bg-slate-950/70 border border-slate-800 rounded-lg px-4 py-3 shrink-0 text-right w-full sm:w-auto">
                          <span className="text-[9px] uppercase tracking-wider text-emerald-400 font-bold block">Pago Estimado Neto</span>
                          <span className="text-xl font-bold font-mono text-emerald-400 block">${roll.netPay.toFixed(2)}</span>
                        </div>
                      </div>

                      {/* Botoneras del Empleado */}
                      <div className="flex flex-col sm:flex-row justify-between items-center pt-3 border-t border-slate-100 gap-3">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={!hasPrev}
                            onClick={() => setWizardSelectedEmployeeId(wizardActiveCompEmployees[currentIndex - 1].id)}
                            className="bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold px-3 py-2 rounded-lg cursor-pointer transition disabled:opacity-30 flex items-center gap-1 hover:bg-slate-100"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                            Anterior
                          </button>
                          <button
                            type="button"
                            disabled={!hasNext}
                            onClick={() => setWizardSelectedEmployeeId(wizardActiveCompEmployees[currentIndex + 1].id)}
                            className="bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold px-3 py-2 rounded-lg cursor-pointer transition disabled:opacity-30 flex items-center gap-1 hover:bg-slate-100"
                          >
                            Siguiente
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setWizardVerifiedEmployees(prev => ({ ...prev, [selectedEmp.id]: true }));
                            if (hasNext) {
                              setWizardSelectedEmployeeId(wizardActiveCompEmployees[currentIndex + 1].id);
                            } else {
                              alert(`¡Los datos de ${selectedEmp.name} de este periodo fueron validados con éxito!`);
                            }
                          }}
                          className={`w-full sm:w-auto font-bold text-xs px-5 py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md ${
                            isVerified 
                              ? 'bg-slate-100 text-slate-500 border border-slate-200 hover:bg-slate-200/80 shadow-none' 
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white hover:scale-[1.02]'
                          }`}
                        >
                          <Check className="w-4 h-4" />
                          {isVerified ? 'Actualización Guardada' : '✓ Guardar y Validar Empleado'}
                        </button>
                      </div>

                    </div>
                  );
                })()}
              </div>

            </div>

            {/* Pie del Wizard */}
            <div className="bg-slate-50 border-t border-slate-100 px-6 py-4 flex flex-col sm:flex-row justify-between items-center shrink-0 gap-4">
              <div className="flex items-center gap-3">
                <div className="text-xs text-slate-600 font-sans">
                  Progreso de Validación: <strong>{Object.values(wizardVerifiedEmployees).filter(Boolean).length} de {employees.filter(e => e.active && e.clientId === activeClientId).length}</strong> empleados listos.
                </div>
                {Object.values(wizardVerifiedEmployees).every(Boolean) && (
                  <span className="flex items-center gap-1 bg-emerald-50 text-emerald-800 text-[10px] font-extrabold px-2 py-1 rounded border border-emerald-100 uppercase tracking-wider scale-95">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    ¡100% Verificado!
                  </span>
                )}
              </div>

              <div className="flex gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setIsConfirmingWizardOpen(false)}
                  className="w-full sm:w-auto bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium text-xs px-5 py-2.5 rounded-xl cursor-pointer transition text-center"
                >
                  Salir del Asistente (Guardar Borrador)
                </button>
                <button
                  type="button"
                  onClick={() => setShowApproveConfirmModal(true)}
                  className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-6 py-2.5 rounded-xl shadow-lg shadow-emerald-100/40 hover:scale-[1.01] active:scale-[0.99] transition cursor-pointer flex items-center justify-center gap-2 text-center"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  Consolidar de forma Definitiva la Nómina
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {showApproveConfirmModal && activePeriod && (
        <div className="fixed inset-0 bg-slate-900/75 backdrop-blur-md flex items-center justify-center p-4 z-55 animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 border border-slate-100 flex flex-col gap-4 animate-in zoom-in-95 duration-200">
            <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center self-center shrink-0">
              <AlertTriangle className="w-6 h-6" />
            </div>
            
            <div className="text-center space-y-1">
              <h3 className="font-bold text-base text-slate-950 font-sans">
                ¿Publicar y Consolidar Nómina?
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed font-sans text-center">
                Está a punto de publicar y APROBAR oficialmente la nómina <strong className="text-slate-800 font-semibold">"{activePeriod.name}"</strong>.
              </p>
            </div>

            <div className="bg-amber-50/50 border border-amber-100/75 rounded-xl p-3.5 text-xs text-slate-600 space-y-1.5 leading-relaxed">
              <p className="font-semibold text-amber-800 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 bg-amber-500 rounded-full"></span>
                Efectos permanentes de esta acción:
              </p>
              <ul className="list-disc pl-4 space-y-1 text-[11px]">
                <li>Se actualizarán los saldos acumulados de vacaciones y enfermedad del personal.</li>
                <li>Se consolida la base tributaria para planillas trimestrales (SINOT, Chof, etc.).</li>
                <li>Se sella el periodo, impidiendo ediciones subsiguientes en el registro de horas.</li>
              </ul>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 mt-2">
              <button
                type="button"
                onClick={() => setShowApproveConfirmModal(false)}
                className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-xs px-4 py-2.5 rounded-lg cursor-pointer transition text-center"
              >
                No, Cancelar
              </button>
              <button
                type="button"
                onClick={handleApprovePeriodDirect}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 py-2.5 rounded-lg cursor-pointer transition text-center shadow-lg shadow-emerald-100/50"
              >
                Sí, Consolidar y Sellar
              </button>
            </div>
          </div>
        </div>
      )}

      {showApproveSuccessModal && (
        <div className="fixed inset-0 bg-slate-900/75 backdrop-blur-md flex items-center justify-center p-4 z-55 animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl p-6 border border-slate-100 flex flex-col text-center gap-4 animate-in zoom-in-95 duration-200">
            <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center self-center shrink-0">
              <Check className="w-6 h-6" />
            </div>
            
            <div className="space-y-1">
              <h3 className="font-bold text-base text-slate-950 font-sans">
                ¡Nómina Consolidada con Éxito!
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed font-sans">
                La nómina fue calculada, aprobada e integrada con éxito al registro patronal local. Los balances de licencia e informes de cumplimiento se han actualizado.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowApproveSuccessModal(false)}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs px-4 py-2.5 rounded-lg cursor-pointer transition text-center mt-2"
            >
              Entendido
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
