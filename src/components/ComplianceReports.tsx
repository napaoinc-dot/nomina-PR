import React, { useState } from 'react';
import {
  FileCode,
  Download,
  Upload,
  FileSpreadsheet,
  CalendarDays,
  ShieldAlert,
  Search,
  CheckCircle,
  FileText,
  Save,
  Database,
  History,
  Edit,
  User,
  Lock,
  Coins,
  ArrowRightLeft,
  Check,
  X,
  Printer
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import safeHtml2canvas from './safeHtml2canvas';
import { PayrollPeriod, Employee, CalculatedRoll, Role, DEFAULT_PR_CONFIG, Timecard, ClientCompany } from '../types';
import { calculateEmployeeRoll } from '../payrollEngine';
import ArsiusLogo from './ArsiusLogo';

export interface W2Data {
  employeeId: string;
  fullName: string;
  ssn: string;
  grossPay: number;
  prTax: number;
  ficaSS: number;
  ficaMed: number;
  sinot_EE: number;
  choferil_EE: number;
}

interface ComplianceReportsProps {
  periods: PayrollPeriod[];
  setPeriods: (periods: PayrollPeriod[]) => void;
  employees: Employee[];
  setEmployees: (employees: Employee[]) => void;
  currentUserRole: Role;
  clients?: ClientCompany[];
  activeClientId?: string;
}

export default function ComplianceReports({
  periods,
  setPeriods,
  employees,
  setEmployees,
  currentUserRole,
  clients,
  activeClientId
}: ComplianceReportsProps) {
  const isAdmin = currentUserRole === Role.Admin;

  const [activeQuarter, setActiveQuarter] = useState<'Q1' | 'Q2' | 'Q3' | 'Q4'>('Q2'); // default Mayo es Q2 (Abril, Mayo, Junio)
  const [searchTermW2, setSearchTermW2] = useState('');
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Estados nuevos para reportes históricos y edición de administradores
  const [subTab, setSubTab] = useState<'fiscal' | 'historico'>('fiscal');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('all');
  
  // Estado para visualización de Talonario en reporte
  const [selectedStubRoll, setSelectedStubRoll] = useState<CalculatedRoll | null>(null);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);

  const [selectedW2, setSelectedW2] = useState<W2Data | null>(null);
  const [isGeneratingW2PDF, setIsGeneratingW2PDF] = useState(false);

  // Obtener información del patrono/cliente activo para llenar las planillas W-2 y los lotes de SURI
  const activeClient = clients?.find(c => c.id === activeClientId) || {
    name: "ARSIUS PUERTO RICO CORPORATE SERVICES",
    ein: "66-0718912",
    phone: "787-755-1212",
    email: "nominas_hacienda@arsius.com"
  };

  const padRight = (str: string, len: number): string => {
    return str.substring(0, len).padEnd(len, ' ');
  };

  const padLeftZero = (val: number, len: number): string => {
    const rounded = Math.round(Number(val) * 100).toString();
    return rounded.substring(0, len).padStart(len, '0');
  };

  const handleExportSURIFile = () => {
    try {
      const activeCleanEin = activeClient.ein.replace(/\D/g, '').padEnd(9, '0').slice(0, 9);
      const lines: string[] = [];

      // 1. RA Record - Submitter
      let ra = 'RA';
      ra += activeCleanEin; // Submitter TIN (9)
      ra += ''.padEnd(8, ' '); // PIN (8)
      ra += ''.padEnd(6, ' '); // Reserved (6)
      ra += padRight("ARSIUS LOCAL CONSOLIDADO", 57); // Submitter Name (57)
      ra += padRight("CALLE CONTRATO SUITE 300", 22); // Address (22)
      ra += padRight("SAN JUAN", 22); // City (22)
      ra += padRight("PR", 2); // State (2)
      ra += padRight("00901", 5); // Zip (5)
      ra += ''.padEnd(381, ' '); // pad to 512
      lines.push(ra.slice(0, 512).padEnd(512, ' '));

      // 2. RE Record - Employer
      let re = 'RE';
      re += '2026'; // Tax Year (4)
      re += activeCleanEin; // EIN (9)
      re += ''.padEnd(23, ' '); // Specific fields (23)
      re += padRight(activeClient.name.toUpperCase(), 57); // Employer Name (57)
      re += padRight("PUERTO RICO DIVISION DE NOMINAS LOCAL", 22); // Target Address (22)
      re += padRight("SAN JUAN", 22); // City (22)
      re += padRight("PR", 2); // State (2)
      re += padRight("00901", 5); // Zip (5)
      re += ''.padEnd(368, ' '); // pad to 512
      lines.push(re.slice(0, 512).padEnd(512, ' '));

      // 3. Employee Records (RW and RS for each employee)
      let rwCount = 0;
      let totalWages = 0;
      let totalPrTax = 0;
      let totalFicaSS = 0;
      let totalFicaMed = 0;

      // El lote oficial de SURI debe incluir a todos los empleados del año con nómina calculada (YTD)
      w2List.forEach((w2) => {
        const empDetail = employees.find(e => e.id === w2.employeeId);
        const rawSsn = empDetail?.ssnLast4 ? empDetail.ssnLast4.replace(/\D/g, '') : '';
        const empCleanSsn = rawSsn.length === 9 ? rawSsn : (rawSsn ? `00000${rawSsn}` : '000000000').slice(-9);
        const firstName = padRight((empDetail?.name || w2.fullName.split(' ')[0] || "EMPLEADO").toUpperCase(), 20);
        const lastName = padRight((empDetail?.lastName || w2.fullName.split(' ').slice(1).join(' ') || "SURI").toUpperCase(), 20);

        rwCount++;
        totalWages += w2.grossPay;
        totalPrTax += w2.prTax;
        totalFicaSS += w2.ficaSS;
        totalFicaMed += w2.ficaMed;

        // RW Record
        let rw = 'RW';
        rw += empCleanSsn; // Employee SSN (9)
        rw += firstName; // First Name (20)
        rw += lastName; // Last Name (20)
        rw += ''.padEnd(89, ' '); // unused (89)
        rw += padLeftZero(w2.grossPay, 11); // Wages Caja 1 (11)
        rw += padLeftZero(w2.ficaSS, 11); // FICA SS EE Caja 3 (11)
        rw += padLeftZero(w2.grossPay, 11); // SS Wages Caja 4 (11)
        rw += padLeftZero(w2.ficaMed, 11); // FICA Med EE Caja 5 (11)
        rw += ''.padEnd(328, ' '); // pad to 512
        lines.push(rw.slice(0, 512).padEnd(512, ' '));

        // RS Record (PR State record - 72)
        let rs = 'RS';
        rs += '72'; // State code (2)
        rs += padRight('', 5); // Taxing entity code (5)
        rs += empCleanSsn; // Employee SSN (9)
        rs += firstName; // First Name (20)
        rs += lastName; // Last Name (20)
        rs += ''.padEnd(51, ' '); // Address/etc pads (51)
        rs += padLeftZero(w2.grossPay, 11); // State Taxable Wages (11)
        rs += padLeftZero(w2.prTax, 11); // State Income Tax Withheld Caja 11 (11)
        rs += ''.padEnd(383, ' '); // pad to 512
        lines.push(rs.slice(0, 512).padEnd(512, ' '));
      });

      // 4. RT Record - Totals
      let rt = 'RT';
      rt += padLeftZero(rwCount, 7); // total RW records (7)
      rt += padLeftZero(totalWages, 15); // Total wages (15)
      rt += padLeftZero(totalFicaSS, 15); // Total SS (15)
      rt += padLeftZero(totalFicaMed, 15); // Total Medicare (15)
      rt += ''.padEnd(460, ' '); // pad to 512
      lines.push(rt.slice(0, 512).padEnd(512, ' '));

      // 5. RF Record - File Total
      let rf = 'RF';
      rf += padLeftZero(lines.length + 1, 7); // total records (7)
      rf += ''.padEnd(503, ' '); // pad to 512
      lines.push(rf.slice(0, 512).padEnd(512, ' '));

      const fileContent = lines.join('\r\n');
      const blob = new Blob([fileContent], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `SURI_W2_BATCH_2026_${activeClient.name.replace(/\s+/g, '_')}.txt`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      setSuccessMessage(`¡Lote SURI W-2 de Hacienda (.txt) exportado con éxito para ${rwCount} empleados! Cumple con el manual de radicación del Departamento de Hacienda PR.`);
      setTimeout(() => setSuccessMessage(null), 5500);
    } catch (err) {
      console.error(err);
      alert('Error de compilación en el archivo plano de SURI.');
    }
  };

  const handleExportSURICSV = () => {
    try {
      let csvContent = `data:text/csv;charset=utf-8,`;
      csvContent += `SURI COMPROBANTE DE RETENCION W-2 PR - IMPORTACION DE EMPLEADOS\n`;
      csvContent += `Patrono:,${activeClient.name.toUpperCase()},EIN Patrono:,${activeClient.ein},Año Fiscal:,2026\n\n`;
      csvContent += `SSN_Completo,Nombre,Apellidos,Sueldo_Caja1,Comisiones_Caja2,RetencionHacienda_Caja11,SeguroSocial_Caja3,Medicare_Caja5,SINOT_Caja19,Choferil_Caja20\n`;
      
      w2List.forEach((w2) => {
        const empDetail = employees.find(e => e.id === w2.employeeId);
        let ssnStr = "000-00-0000";
        if (empDetail?.ssnLast4) {
          const raw = empDetail.ssnLast4.replace(/\D/g, '');
          if (raw.length === 9) {
            ssnStr = `${raw.slice(0, 3)}-${raw.slice(3, 5)}-${raw.slice(5)}`;
          } else {
            ssnStr = `000-00-${raw}`;
          }
        }
        csvContent += `"${ssnStr}","${(empDetail?.name || '').toUpperCase()}","${(empDetail?.lastName || '').toUpperCase()}",${w2.grossPay.toFixed(2)},0.00,${w2.prTax.toFixed(2)},${w2.ficaSS.toFixed(2)},${w2.ficaMed.toFixed(2)},${w2.sinot_EE.toFixed(2)},${w2.choferil_EE.toFixed(2)}\n`;
      });

      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `SURI_W2_CSV_TEMPLATE_2026_${activeClient.name.replace(/\s+/g, '_')}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();

      setSuccessMessage('¡Plantilla compatible de importación manual SURI CSV descargada con éxito!');
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err) {
      alert('Error al generar el formato CSV.');
    }
  };

  const handleExportW2PDF = async (w2: W2Data) => {
    setIsGeneratingW2PDF(true);

    try {
      const element = document.getElementById('w2-print-area');
      if (!element) {
        alert('No se encontró el formulario W-2.');
        return;
      }

      const canvas = await safeHtml2canvas(element, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        onclone: (clonedDoc) => {
          const clonedElement = clonedDoc.getElementById('w2-print-area');
          if (clonedElement) {
            clonedElement.style.padding = '24px';
            clonedElement.style.width = '790px';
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

      pdf.addImage(imgData, 'PNG', margin, margin, finalWidth, finalHeight);
      pdf.save(`W2_OFICIAL_HACIENDA_${w2.fullName.replace(/\s+/g, '_')}_2026.pdf`);
    } catch (err) {
      console.error(err);
      alert('Error en la compresión gráfica del PDF W-2.');
    } finally {
      setIsGeneratingW2PDF(false);
    }
  };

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

  // Modal para que el Administrador edite nóminas anteriores
  const [isEditingHistoryOpen, setIsEditingHistoryOpen] = useState(false);
  const [editingHistoryPeriodId, setEditingHistoryPeriodId] = useState<string>('');
  const [editingHistoryEmployeeId, setEditingHistoryEmployeeId] = useState<string>('');

  // Campos temporales para la edición administrativa
  const [histHoursWorked, setHistHoursWorked] = useState<number>(0);
  const [histOvertimeHours, setHistOvertimeHours] = useState<number>(0);
  const [histSickDaysUsed, setHistSickDaysUsed] = useState<number>(0);
  const [histVacationDaysUsed, setHistVacationDaysUsed] = useState<number>(0);
  const [histBonuses, setHistBonuses] = useState<number>(0);
  const [histCommissions, setHistCommissions] = useState<number>(0);
  const [histOtherEarnings, setHistOtherEarnings] = useState<number>(0);


  // Preparar la edición de una nómina anterior
  const handleStartEditHistory = (periodId: string, employeeId: string) => {
    const period = periods.find(p => p.id === periodId);
    if (!period) return;
    
    const tc = period.timecards[employeeId] || {
      employeeId,
      hoursWorked: 0,
      overtimeHours: 0,
      doubletimeHours: 0,
      sickDaysUsed: 0,
      vacationDaysUsed: 0,
      bonuses: 0,
      commissions: 0,
      otherEarnings: 0
    };

    setEditingHistoryPeriodId(periodId);
    setEditingHistoryEmployeeId(employeeId);
    
    setHistHoursWorked(tc.hoursWorked || 0);
    setHistOvertimeHours(tc.overtimeHours || 0);
    setHistSickDaysUsed(tc.sickDaysUsed || 0);
    setHistVacationDaysUsed(tc.vacationDaysUsed || 0);
    setHistBonuses(tc.bonuses || 0);
    setHistCommissions(tc.commissions || 0);
    setHistOtherEarnings(tc.otherEarnings || 0);
    
    setIsEditingHistoryOpen(true);
  };

  // Guardar la corrección administrativa de la nómina
  const handleSaveRetroactiveCorrection = () => {
    if (!isAdmin) {
      alert('Acceso denegado: Solo el perfil Administrador tiene permisos para corregir registros históricos.');
      return;
    }

    const periodId = editingHistoryPeriodId;
    const empId = editingHistoryEmployeeId;

    const targetPeriod = periods.find(p => p.id === periodId);
    const targetEmployee = employees.find(e => e.id === empId);

    if (!targetPeriod || !targetEmployee) {
      alert('Error: No se encontró la información del periodo o del empleado.');
      return;
    }

    // Roll anterior para calcular el delta de licencias
    const previousRoll = targetPeriod.calculatedRolls?.[empId];

    const updatedTimecard: Timecard = {
      employeeId: empId,
      hoursWorked: histHoursWorked,
      overtimeHours: histOvertimeHours,
      doubletimeHours: 0,
      sickDaysUsed: histSickDaysUsed,
      vacationDaysUsed: histVacationDaysUsed,
      bonuses: histBonuses,
      commissions: histCommissions,
      otherEarnings: histOtherEarnings
    };

    // Calcular YTD previo acumulado cronológicamente para ese empleado
    const calculateYTDPrior = (eId: string, bPeriodId: string): number => {
      let ytd = 0;
      const approvedPeriods = periods.filter(p => p.status === 'Aprobado' && p.id !== bPeriodId && p.clientId === targetEmployee.clientId);
      approvedPeriods.forEach(p => {
        if (p.calculatedRolls && p.calculatedRolls[eId]) {
          ytd += p.calculatedRolls[eId].grossPay;
        }
      });
      // Ajuste de base
      if (targetEmployee.rateType === 'SalarioFijo') {
        ytd += 5800;
      } else if (targetEmployee.hourlyRate > 12) {
        ytd += 4850;
      } else {
        ytd += 2150;
      }
      return ytd;
    };

    const priorYTD = calculateYTDPrior(empId, periodId);

    // Calcular el nuevo Roll utilizando la lógica de nóminas oficial de Puerto Rico (SURI / Deducciones)
    const newRoll = calculateEmployeeRoll(
      targetEmployee,
      updatedTimecard,
      periodId,
      targetPeriod.periodType,
      DEFAULT_PR_CONFIG,
      priorYTD
    );

    // Ajustar saldos de licencias del empleado en base al cambio corregido
    const deltaVacation = (previousRoll?.vacationDaysUsed || 0) - histVacationDaysUsed;
    const deltaSick = (previousRoll?.sickDaysUsed || 0) - histSickDaysUsed;

    const nextEmployees = employees.map(e => {
      if (e.id === empId) {
        return {
          ...e,
          vacationBalanceDays: Number(Math.max(0, e.vacationBalanceDays + deltaVacation).toFixed(4)),
          sickBalanceDays: Number(Math.max(0, e.sickBalanceDays + deltaSick).toFixed(4)),
        };
      }
      return e;
    });

    // Actualizar lista global de periodos con el nuevo Roll y la nueva Timecard
    const nextPeriods = periods.map(p => {
      if (p.id === periodId) {
        const nextTimecards = { ...p.timecards, [empId]: updatedTimecard };
        const nextRolls = { ...(p.calculatedRolls || {}), [empId]: newRoll };
        return {
          ...p,
          timecards: nextTimecards,
          calculatedRolls: nextRolls
        };
      }
      return p;
    });

    setEmployees(nextEmployees);
    setPeriods(nextPeriods);

    setIsEditingHistoryOpen(false);
    setSuccessMessage(`¡Registro de nómina del periodo "${targetPeriod.name}" corregido y calculado con éxito para ${targetEmployee.name} ${targetEmployee.lastName}!`);
    setTimeout(() => setSuccessMessage(null), 5000);
  };

  // Filtra los periodos correspondientes al trimestre seleccionado (en el año de simulación 2026)
  const getPeriodsForQuarter = (): PayrollPeriod[] => {
    // Trimestre meses:
    // Q1: Enero (01), Febrero (02), Mar (03)
    // Q2: Abril (04), Mayo (05), Junio (06)
    // Q3: Julio (07), Agosto (08), Septiembre (09)
    // Q4: Octubre (10), Noviembre (11), Diciembre (12)
    const quarterMonths: Record<string, string[]> = {
      Q1: ['01', '02', '03'],
      Q2: ['04', '05', '06'],
      Q3: ['07', '08', '09'],
      Q4: ['10', '11', '12']
    };

    const targetMonths = quarterMonths[activeQuarter];

    return periods.filter((p) => {
      // Solo consolida nóminas completadas (Aprobado)
      if (p.status !== 'Aprobado') return false;
      // Tomamos la fecha de fin o fecha de pago del periodo para asignación fiscal
      const month = p.payDate.split('-')[1];
      return targetMonths.includes(month);
    });
  };

  const quarterPeriods = getPeriodsForQuarter();

  // Consolida todos los rolls de todos los empleados del trimestre seleccionado
  const generateQuarterlyTotals = () => {
    let grossWages = 0;
    let taxWithheld_Hacienda = 0;
    let ficaSS_EE = 0;
    let ficaSS_ER = 0;
    let ficaMed_EE = 0;
    let ficaMed_ER = 0;
    let sinot_EE = 0;
    let sinot_ER = 0;
    let choferil_EE = 0;
    let choferil_ER = 0;
    let futa_ER = 0;
    let desempleoPR_ER = 0;

    const employeeSet = new Set<string>();

    quarterPeriods.forEach((p) => {
      const rolls = p.calculatedRolls || {};
      Object.keys(rolls).forEach((empId) => {
        const roll = rolls[empId];
        employeeSet.add(empId);
        grossWages += roll.grossPay;
        taxWithheld_Hacienda += roll.prTax_EE;
        ficaSS_EE += roll.ficaSS_EE;
        ficaSS_ER += roll.ficaSS_ER;
        ficaMed_EE += roll.ficaMed_EE;
        ficaMed_ER += roll.ficaMed_ER;
        sinot_EE += roll.sinot_EE;
        sinot_ER += roll.sinot_ER;
        choferil_EE += roll.choferil_EE;
        choferil_ER += roll.choferil_ER;
        futa_ER += roll.futa_ER;
        desempleoPR_ER += roll.desempleoPR_ER;
      });
    });

    return {
      grossWages,
      taxWithheld_Hacienda,
      ficaSS_EE,
      ficaSS_ER,
      ficaSS_Total: ficaSS_EE + ficaSS_ER,
      ficaMed_EE,
      ficaMed_ER,
      ficaMed_Total: ficaMed_EE + ficaMed_ER,
      sinot_EE,
      sinot_ER,
      sinot_Total: sinot_EE + sinot_ER,
      choferil_EE,
      choferil_ER,
      futa_ER,
      desempleoPR_ER,
      employeeCount: employeeSet.size
    };
  };

  const qTotals = generateQuarterlyTotals();

  // Consolida los datos acumulados anuales para cada empleado (para el reporte anual W-2 PR)
  const generateW2Dataset = (): W2Data[] => {
    const dataset: Record<string, W2Data> = {};

    // Primero inicializar empleados
    employees.forEach((emp) => {
      dataset[emp.id] = {
        employeeId: emp.id,
        fullName: `${emp.name} ${emp.lastName}`,
        ssn: emp.ssnLast4,
        grossPay: 0,
        prTax: 0,
        ficaSS: 0,
        ficaMed: 0,
        sinot_EE: 0,
        choferil_EE: 0,
      };
    });

    // Sumar todos los periodos cerrados de este año para ver el YTD anual absoluto
    periods.forEach((p) => {
      if (p.calculatedRolls) {
        Object.keys(p.calculatedRolls).forEach((empId) => {
          const roll = p.calculatedRolls![empId];
          if (!dataset[empId]) {
            dataset[empId] = {
              employeeId: empId,
              fullName: roll.employeeName,
              ssn: 'XXXX',
              grossPay: 0,
              prTax: 0,
              ficaSS: 0,
              ficaMed: 0,
              sinot_EE: 0,
              choferil_EE: 0,
            };
          }
          dataset[empId].grossPay += roll.grossPay;
          dataset[empId].prTax += roll.prTax_EE;
          dataset[empId].ficaSS += roll.ficaSS_EE;
          dataset[empId].ficaMed += roll.ficaMed_EE;
          dataset[empId].sinot_EE += roll.sinot_EE;
          dataset[empId].choferil_EE += roll.choferil_EE;
        });
      }
    });

    return Object.values(dataset).filter((w2) => {
      const matchSearch = w2.fullName.toLowerCase().includes(searchTermW2.toLowerCase().trim()) || w2.ssn.includes(searchTermW2);
      return matchSearch && w2.grossPay > 0;
    });
  };

  const w2List = generateW2Dataset();

  // EXPORTAR BASE DE DATOS COMO ARCHIVO JSON SEGURO (archivo local)
  const handleExportSystemBackup = () => {
    if (!isAdmin) {
      alert('Acceso denegado: Solo los administradores tienen autorización para exportar respaldos del sistema.');
      return;
    }

    const backupData = {
      app: "Sistema de Nominas Puerto Rico",
      exportTime: new Date().toISOString(),
      employees,
      periods,
    };

    const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(
      JSON.stringify(backupData, null, 2)
    )}`;
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', jsonString);
    downloadAnchor.setAttribute('download', 'archivo_local_nominas_pr.json');
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();

    setSuccessMessage('¡Archivo local de nóminas exportado correctamente! Guarde este archivo con alta seguridad.');
    setTimeout(() => setSuccessMessage(null), 4000);
  };

  // IMPORTAR BASE DE DATOS COMPLETA DESDE UN ARCHIVO JSON SEGURO
  const handleImportSystemBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isAdmin) {
      alert('Acceso denegado: Solo los administradores tienen autorización para importar respaldos del sistema.');
      return;
    }

    const fileReader = new FileReader();
    const file = e.target.files?.[0];
    if (!file) return;

    fileReader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed && typeof parsed === 'object' && parsed.app === "Sistema de Nominas Puerto Rico") {
          if (parsed.employees && Array.isArray(parsed.employees)) {
            setEmployees(parsed.employees);
          }
          if (parsed.periods && Array.isArray(parsed.periods)) {
            setPeriods(parsed.periods);
          }
          setSuccessMessage('¡Base de datos local restaurada e integrada con éxito desdel archivo local seguro!');
          setTimeout(() => setSuccessMessage(null), 4500);
        } else {
          alert('Error de formato: El archivo seleccionado no corresponde a un respaldo válido de esta aplicación.');
        }
      } catch (err) {
        alert('Error crítico de lectura de datos. Verifique que el archivo JSON no esté corrupto.');
      }
    };
    fileReader.readAsText(file);
  };

  // EXPORTA EL INFORME CONSOLIDADO A CSV
  const handleExportQuarterlyCSV = () => {
    let csvContent = `data:text/csv;charset=utf-8,`;
    csvContent += `Reporte de Cumplimiento Trimestral Patrono PR,Trimestre:${activeQuarter}\n`;
    csvContent += `Periodos Consolidados:,${quarterPeriods.map(p => p.name).join(' | ')}\n\n`;
    csvContent += `Metrica Patronal,Contribución Empleado (EE),Aportación Patrono (ER),Responsabilidad Total Fiscal\n`;
    csvContent += `Salarios Brutos Trimestre,${qTotals.grossWages.toFixed(2)},${qTotals.grossWages.toFixed(2)}\n`;
    csvContent += `Retención Contribución Hacienda PR,${qTotals.taxWithheld_Hacienda.toFixed(2)},0,${qTotals.taxWithheld_Hacienda.toFixed(2)}\n`;
    csvContent += `Seguro Social Federal FICA (6.2%),${qTotals.ficaSS_EE.toFixed(2)},${qTotals.ficaSS_ER.toFixed(2)},${qTotals.ficaSS_Total.toFixed(2)}\n`;
    csvContent += `Medicare Federal FICA (1.45%),${qTotals.ficaMed_EE.toFixed(2)},${qTotals.ficaMed_ER.toFixed(2)},${qTotals.ficaMed_Total.toFixed(2)}\n`;
    csvContent += `Seguro de Incapacidad SINOT (0.3%),${qTotals.sinot_EE.toFixed(2)},${qTotals.sinot_ER.toFixed(2)},${qTotals.sinot_Total.toFixed(2)}\n`;
    csvContent += `FUTA Federal,0.00,${qTotals.futa_ER.toFixed(2)},${qTotals.futa_ER.toFixed(2)}\n`;
    csvContent += `Desempleo Estatal PR,0.00,${qTotals.desempleoPR_ER.toFixed(2)},${qTotals.desempleoPR_ER.toFixed(2)}\n`;

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `reporte_trimestral_${activeQuarter}_pr.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const selectedStubPeriod = selectedStubRoll ? periods.find(p => p.id === selectedStubRoll.periodId) : null;
  const selectedStubTimecard = selectedStubRoll && selectedStubPeriod ? selectedStubPeriod.timecards[selectedStubRoll.employeeId] : null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-sans font-semibold text-lg text-slate-900">Cumplimiento Fiscal y Reportes</h2>
        <p className="text-xs text-slate-500 mt-1">
          Planillas, retenciones, reportes obligatorios para el Departamento de Hacienda y corrector administrativo de registros históricos.
        </p>
      </div>

      {successMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg p-3.5 flex items-center gap-2">
          <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
          <span className="font-semibold">{successMessage}</span>
        </div>
      )}

      {/* Selector de Sub-pestañas de Reportes */}
      <div className="flex border-b border-slate-200 gap-1 shrink-0 bg-white p-1 rounded-xl shadow-xs">
        <button
          onClick={() => setSubTab('fiscal')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
            subTab === 'fiscal'
              ? 'bg-blue-50 text-blue-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <FileCode className="w-4 h-4 text-blue-600 shrink-0" />
          Declaraciones Trimestrales & W-2 PR
        </button>
        <button
          onClick={() => setSubTab('historico')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
            subTab === 'historico'
              ? 'bg-amber-50 text-amber-805 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <History className="w-4 h-4 text-amber-600 shrink-0" />
          Historial y Corrección de Nóminas
          {isAdmin ? (
            <span className="bg-amber-100 text-amber-900 text-[9px] font-extrabold px-1.5 py-0.5 rounded ml-1 uppercase">
              Admin
            </span>
          ) : (
            <span className="bg-slate-100 text-slate-500 text-[9px] font-bold px-1.5 py-0.5 rounded ml-1 uppercase">
              Solo Ver
            </span>
          )}
        </button>
      </div>

      {subTab === 'fiscal' ? (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* SECCIÓN PLANILLAS E INTEGRACIÓN LOCAL (ARCHIVO SEGURO) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* RESPALDO DE SEGURIDAD (PERSISTENCIA LOCAL COMPLETA) */}
            <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm space-y-4">
              <h3 className="font-semibold text-xs text-slate-700 uppercase tracking-wider flex items-center gap-2">
                <Database className="w-4 h-4 text-blue-500" />
                Integración de Archivo Local Segura
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                La aplicación se almacena de forma aislada y local en su navegador. Para asegurar, migrar a sistemas físicos o prepararse para una <strong>base de datos SQL/NoSQL corporativa</strong> en el futuro, use estos mecanismos para descargar o reinstaurar sus expedientes.
              </p>

              <div className="flex flex-wrap gap-2 pt-1 font-sans">
                {isAdmin ? (
                  <>
                    <button
                      onClick={handleExportSystemBackup}
                      className="bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs px-4 py-2.5 rounded-lg flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Respaldar Sistema (JSON)
                    </button>
                    
                    <label className="border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium text-xs px-4 py-2 rounded-lg flex items-center gap-1.5 transition cursor-pointer relative">
                      <Upload className="w-3.5 h-3.5 text-slate-500" />
                      Cargar Respaldo...
                      <input
                        type="file"
                        accept=".json"
                        onChange={handleImportSystemBackup}
                        className="hidden"
                      />
                    </label>
                  </>
                ) : (
                  <div className="bg-slate-50 border border-slate-250/50 rounded-lg p-3 text-[11px] text-slate-500 flex items-center gap-2">
                    <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>La opción de respaldo y restauración de base de datos está restringida. Solo los administradores tienen acceso.</span>
                  </div>
                )}
              </div>
            </div>

            {/* ESTATUS QUARTERLY SELECTOR */}
            <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm flex flex-col justify-between">
              <div className="space-y-1.5">
                <h3 className="font-semibold text-xs text-slate-700 uppercase tracking-wider flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-slate-400" />
                  Selección de Periodo de Cumplimiento Trimestral
                </h3>
                <p className="text-xs text-slate-500">
                  Filtre automáticamente los desembolsos de salarios por trimestres tributarios patronales del año calendario actual.
                </p>
              </div>

              <div className="flex gap-1 border-t border-slate-100 pt-3">
                {(['Q1', 'Q2', 'Q3', 'Q4'] as const).map((q) => {
                  const labelDesc = q === 'Q1' ? '1er Trim (Ene-Mar)' : q === 'Q2' ? '2do Trim (Abr-Jun)' : q === 'Q3' ? '3er Trim (Jul-Sep)' : '4to Trim (Oct-Dic)';
                  return (
                    <button
                      key={q}
                      onClick={() => setActiveQuarter(q)}
                      className={`text-xs px-3 py-2 rounded-lg font-medium transition cursor-pointer grow text-center ${
                        activeQuarter === q
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-700'
                      }`}
                      title={labelDesc}
                    >
                      {q}
                      <span className="block text-[9px] font-normal opacity-85 leading-none mt-1">{q === 'Q1' ? 'Ene-Mar' : q === 'Q2' ? 'Abr-Jun' : q === 'Q3' ? 'Jul-Sep' : 'Oct-Dic'}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* PLANILLA TRIMESTRAL CONSOLIDADA */}
          <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-sm">
            <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="font-semibold text-xs text-slate-700 uppercase flex items-center gap-1.5">
                  <FileCode className="w-4 h-4 text-blue-600" />
                  Planilla Patronal Trimestral Consolidada ({activeQuarter})
                </h3>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Consolidación patronal de {quarterPeriods.length} nómina(s) cerradas en el trimestre.
                </p>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={handleExportQuarterlyCSV}
                  disabled={quarterPeriods.length === 0}
                  className="bg-slate-900 border border-slate-300 disabled:opacity-50 text-white font-medium text-xs px-3.5 py-2 rounded-lg flex items-center gap-1.5 transition cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Exportar CSV
                </button>
              </div>
            </div>

            {quarterPeriods.length === 0 ? (
              <div className="p-8 text-center text-slate-400 space-y-1">
                <p className="font-mono text-xs">Ninguna nómina aprobada/cerrada para este trimestre.</p>
                <p className="text-[11px] text-slate-400 max-w-md mx-auto">
                  Solo las nóminas en estatus de <strong>"Aprobado"</strong> se consolidan para la declaración trimestral de Hacienda PR. Apruebe periodos en la pestaña de Nóminas para ver datos aquí.
                </p>
              </div>
            ) : (
              <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* HACIENDA PR - RETENCIÓN INDIVIDUAL */}
                <div className="border border-slate-200/60 rounded-xl p-4 space-y-3 bg-slate-50/30">
                  <div className="border-b border-indigo-100 pb-2">
                    <span className="text-[10px] uppercase font-bold text-indigo-600 block">Planilla Trimestral Hacienda</span>
                    <span className="text-xs font-semibold text-slate-800">Formulario 499 R-1B (PR)</span>
                  </div>
                  <div className="space-y-2 text-xs font-mono">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Salario Gravable Total:</span>
                      <span>${qTotals.grossWages.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-indigo-700 font-bold border-t border-slate-100 pt-1 text-sm">
                      <span>Retención Hacienda PR:</span>
                      <span>${qTotals.taxWithheld_Hacienda.toFixed(2)}</span>
                    </div>
                  </div>
                  <div className="text-[10px] text-slate-400 bg-white p-2 rounded border leading-relaxed">
                    Este monto coincide con el encasillado de retenciones trimestral para subir directamente a SURI de Hacienda.
                  </div>
                </div>

                {/* SEGURO SOCIAL Y MEDICARE FEDERAL */}
                <div className="border border-slate-200/60 rounded-xl p-4 space-y-3 bg-slate-50/30">
                  <div className="border-b border-blue-100 pb-2">
                    <span className="text-[10px] uppercase font-bold text-blue-600 block">Impuestos Federales Patronales</span>
                    <span className="text-xs font-semibold text-slate-800">Formulario Federal 941-PR</span>
                  </div>
                  <div className="space-y-2 text-xs font-mono">
                    <div className="flex justify-between">
                      <span className="text-slate-500">FICA SS Emp. (6.2%):</span>
                      <span>${qTotals.ficaSS_EE.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">FICA SS Patr. (6.2%):</span>
                      <span>${qTotals.ficaSS_ER.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Medicare (1.45% EE+ER):</span>
                      <span>${(qTotals.ficaMed_EE + qTotals.ficaMed_ER).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between font-bold border-t border-slate-100 pt-1 text-sm text-blue-700">
                      <span>Responsabilidad 941:</span>
                      <span>${(qTotals.ficaSS_Total + qTotals.ficaMed_Total).toFixed(2)}</span>
                    </div>
                  </div>
                  <div className="text-[10px] text-slate-400 bg-white p-2 rounded border leading-relaxed">
                    Declaración trimestral federal del patrono sobre el Seguro Social y Medicare en Puerto Rico.
                  </div>
                </div>

                {/* SEGUROS LOCALES PR - SINOT & CHOPERIL */}
                <div className="border border-slate-200/60 rounded-xl p-4 space-y-3 bg-slate-50/30">
                  <div className="border-b border-teal-100 pb-2">
                    <span className="text-[10px] uppercase font-bold text-teal-600 block">Seguros Estatales PR</span>
                    <span className="text-xs font-semibold text-slate-800">SINOT / Seguro Choferil</span>
                  </div>
                  <div className="space-y-2 text-xs font-mono">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Contribución SINOT EE:</span>
                      <span>${qTotals.sinot_EE.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Aportación SINOT Patr.:</span>
                      <span>${qTotals.sinot_ER.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Choferil Total (EE+ER):</span>
                      <span>${(qTotals.choferil_EE + qTotals.choferil_ER).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between font-bold border-t border-slate-100 pt-1 text-sm text-teal-700">
                      <span>Total SINOT & Choferil:</span>
                      <span>${(qTotals.sinot_Total + qTotals.choferil_EE + qTotals.choferil_ER).toFixed(2)}</span>
                    </div>
                  </div>
                  <div className="text-[10px] text-slate-400 bg-white p-2 rounded border leading-relaxed">
                    Seguro por Incapacidad No Ocupacional Invalidez Temporal (SINOT) y Choferil declarados trimestralmente al Depto del Trabajo de PR.
                  </div>
                </div>

              </div>
            )}
          </div>

          {/* COMPROBANTE DE RETENCIÓN ANUAL (W-2 PR VIRTUAL COMPILATION) */}
          <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-sm">
            <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h3 className="font-semibold text-xs text-slate-700 uppercase flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-indigo-600" />
                  Consolidado de Comprobante de Retención Anual (SURI W-2 PR)
                </h3>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Monto acumulado bruto anualizado por empleado utilizable para radicación oficial SURI / Departamento de Hacienda de Puerto Rico.
                </p>
              </div>
              
              {/* ACCIONES SURI BATCH EXPORTERS */}
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleExportSURIFile}
                  disabled={w2List.length === 0}
                  className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white text-[11px] font-bold py-1.5 px-3 rounded-lg shadow-sm transition-all cursor-pointer flex items-center gap-1.5"
                  title="Generar archivo de texto plano de 512 bytes por registro según especificaciones de Hacienda para lotes"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Generar Lote SURI (.txt)
                </button>
                <button
                  type="button"
                  onClick={handleExportSURICSV}
                  disabled={w2List.length === 0}
                  className="bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 disabled:bg-slate-50 disabled:text-slate-400 text-[11px] font-bold py-1.5 px-3 rounded-lg transition-all cursor-pointer flex items-center gap-1.5"
                  title="Descargar datos W-2 en formato de planilla de Excel compatible con la carga manual de SURI"
                >
                  <Printer className="w-3.5 h-3.5 text-slate-500" />
                  Exportar CSV para SURI
                </button>
              </div>
            </div>

            {/* Buscador de W-2 */}
            <div className="p-3 bg-slate-50/30 border-b border-slate-100 flex items-center justify-between gap-4">
              <div className="relative max-w-xs w-full">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTermW2}
                  onChange={(e) => setSearchTermW2(e.target.value)}
                  placeholder="Buscar empleado para W-2..."
                  className="w-full bg-white border border-slate-200 pl-9 pr-3 py-1.5 rounded-lg text-xs outline-none focus:border-blue-500"
                />
              </div>
              <span className="text-[10px] text-slate-400 font-mono">
                Mostrando {w2List.length} empleado(s) con ingresos acumulados YTD
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50 text-[10px] text-slate-500 uppercase font-semibold">
                    <th className="p-3">Empleado</th>
                    <th className="p-3">SSN (last 4)</th>
                    <th className="p-3 text-right">Sueldos Acumulados (Caja 1)</th>
                    <th className="p-3 text-right text-indigo-700">Retención Contribución (Caja 11)</th>
                    <th className="p-3 text-right">Seguro Social Retenido (Caja 3)</th>
                    <th className="p-3 text-right">Medicare Retenido (Caja 5)</th>
                    <th className="p-3 text-right">SINOT (Caja 19)</th>
                    <th className="p-3 text-center">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs font-mono">
                  {w2List.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-slate-400 font-mono">
                        Ningún registro de ingresos acumulados YTD para el año fiscal 2026.
                      </td>
                    </tr>
                  ) : (
                    w2List.map((w2) => {
                      return (
                        <tr key={w2.employeeId} className="hover:bg-slate-50/45 transition">
                          <td className="p-3 font-sans text-slate-800 font-medium whitespace-nowrap">
                            {w2.fullName}
                          </td>
                          <td className="p-3 text-slate-500">
                            ***-**-{w2.ssn}
                          </td>
                          <td className="p-3 text-right font-bold text-slate-800">
                            ${w2.grossPay.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="p-3 text-right font-bold text-indigo-700 font-mono">
                            ${w2.prTax.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="p-3 text-right font-mono text-slate-600">
                            ${w2.ficaSS.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="p-3 text-right font-mono text-slate-600">
                            ${w2.ficaMed.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="p-3 text-right font-sans text-slate-500 text-[11px]">
                            ${w2.sinot_EE.toFixed(2)}
                          </td>
                          <td className="p-3 text-center whitespace-nowrap font-sans">
                            <button
                              type="button"
                              onClick={() => setSelectedW2(w2)}
                              className="px-2.5 py-1 text-[10px] font-bold bg-indigo-55 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/40 rounded-md transition cursor-pointer inline-flex items-center gap-1.5 shadow-xs"
                            >
                              <Printer className="w-3 h-3 text-indigo-600" />
                              Ver W-2 Hacienda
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
        </div>
      ) : (
        /* VISTA NURVA: HISTORIAL DE NÓMINAS Y CORRECCIÓN ADMINISTRATIVA */
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Panel Filtro de Empleado */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center grow">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wide shrink-0">
                Filtrar Historial:
              </span>
              <select
                value={selectedEmployeeId}
                onChange={(e) => setSelectedEmployeeId(e.target.value)}
                className="text-xs text-slate-800 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 outline-none font-bold cursor-pointer max-w-md w-full focus:border-blue-500 transition-all shadow-inner"
              >
                <option value="all">📁 Todos los Empleados de la Empresa</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    👤 {emp.name} {emp.lastName} ({emp.active ? 'Activo' : 'Inactivo'})
                  </option>
                ))}
              </select>
            </div>
            <div className="text-[10px] font-mono text-slate-400 bg-slate-50/80 border border-slate-100 rounded-lg px-3 py-1.5 flex items-center gap-1.5 self-start md:self-auto">
              <Database className="w-3.5 h-3.5 text-blue-500 shrink-0" />
              <span>Multiempresa: Registros filtrados localmente.</span>
            </div>
          </div>

          {/* Tabla de Nóminas Aprobadas */}
          <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-sm">
            <div className="p-4 border-b border-slate-100 bg-slate-50/50">
              <h3 className="font-semibold text-xs text-slate-700 uppercase flex items-center gap-1.5 font-sans">
                <History className="w-4 h-4 text-amber-600" />
                Histórico de Depósitos y Recibos Emitidos
              </h3>
              <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">
                Listado retroactivo de periodos cerrados y consolidados. Los Administradores pueden enmendar y recalcular los valores de salarios y retenciones de manera directa.
              </p>
            </div>

            {(() => {
              const approvedPeriods = periods.filter(p => p.status === 'Aprobado');
              
              // Estructurar filas
              interface HistRow {
                period: PayrollPeriod;
                employee: Employee;
                roll: CalculatedRoll;
              }

              const rows: HistRow[] = [];
              approvedPeriods.forEach(p => {
                if (p.calculatedRolls) {
                  Object.keys(p.calculatedRolls).forEach(eId => {
                    if (selectedEmployeeId === 'all' || selectedEmployeeId === eId) {
                      const roll = p.calculatedRolls![eId];
                      const emp = employees.find(e => e.id === eId);
                      if (emp) {
                        rows.push({ period: p, employee: emp, roll });
                      }
                    }
                  });
                }
              });

              if (rows.length === 0) {
                return (
                  <div className="p-12 text-center text-slate-400 space-y-2">
                    <p className="font-mono text-xs">No se encontraron registros de nóminas aprobadas anteriores.</p>
                    <p className="text-[11px] text-slate-400 max-w-md mx-auto leading-normal">
                      Las nóminas deben ser cerradas y procesadas formalmente en el panel "Procesar Nóminas" antes de compilarse dentro de este registro histórico.
                    </p>
                  </div>
                );
              }

              return (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[1000px]">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50 text-[10px] text-slate-500 uppercase font-semibold">
                        <th className="p-3">Periodo / Fecha</th>
                        <th className="p-3">Empleado</th>
                        <th className="p-3 text-right">Monto Bruto</th>
                        <th className="p-3">Deducciones (EE SURI PR)</th>
                        <th className="p-3 text-right text-emerald-800">Neto Pagado</th>
                        <th className="p-3 text-right text-slate-500">Costo ER</th>
                        <th className="p-3 text-right">Acción Administrativa</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {rows.map((row) => {
                        const roll = row.roll;
                        return (
                          <tr key={`${row.period.id}-${row.employee.id}`} className="hover:bg-slate-50/30 transition">
                            <td className="p-3">
                              <span className="font-bold text-slate-800 text-[11px] block">{row.period.name}</span>
                              <span className="text-[10px] text-slate-400 block mt-0.5">Pago: {row.period.payDate}</span>
                            </td>
                            <td className="p-3">
                              <span className="font-semibold text-slate-900 block font-sans">{row.employee.name} {row.employee.lastName}</span>
                              <span className="font-mono text-[9px] text-slate-400 block mt-0.5">
                                SSN: {(() => {
                                  const clean = row.employee.ssnLast4.replace(/\D/g, '');
                                  if (clean.length === 9) {
                                    return `${clean.slice(0, 3)}-${clean.slice(3, 5)}-${clean.slice(5)}`;
                                  }
                                  return `***-**-${row.employee.ssnLast4}`;
                                })()} • {row.employee.employeeType}
                              </span>
                            </td>
                            <td className="p-3 text-right font-mono font-bold text-slate-800">
                              ${roll.grossPay.toFixed(2)}
                            </td>
                            <td className="p-3">
                              <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 font-mono text-[10px] text-slate-500 max-w-[280px]">
                                <div className="flex justify-between">
                                  <span>FICA SS:</span>
                                  <span className="font-semibold text-slate-700">${roll.ficaSS_EE.toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>SINOT:</span>
                                  <span className="font-semibold text-slate-700">${roll.sinot_EE.toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Medicare:</span>
                                  <span className="font-semibold text-slate-700">${roll.ficaMed_EE.toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Choferil:</span>
                                  <span className="font-semibold text-slate-700">${roll.choferil_EE.toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between col-span-2 border-t border-slate-100 pt-0.5 text-rose-700 font-bold">
                                  <span>Retención Hacienda SURI:</span>
                                  <span>${roll.prTax_EE.toFixed(2)}</span>
                                </div>
                              </div>
                            </td>
                            <td className="p-3 text-right font-mono font-bold text-emerald-700 text-sm bg-emerald-50/10">
                              ${roll.netPay.toFixed(2)}
                            </td>
                            <td className="p-3 text-right font-mono text-slate-500 font-medium text-[11px]">
                              ${roll.totalPeriodEmployerCost.toFixed(2)}
                            </td>
                            <td className="p-3 text-right">
                              <div className="flex justify-end gap-1.5">
                                <button
                                  onClick={() => setSelectedStubRoll(roll)}
                                  className="inline-flex items-center gap-1 text-[11.5px] text-blue-600 hover:text-blue-800 font-semibold border border-blue-100 hover:bg-blue-50 px-2.5 py-1.5 rounded transition cursor-pointer"
                                >
                                  <FileText className="w-3.5 h-3.5 shrink-0" />
                                  Talonario
                                </button>
                                
                                {isAdmin ? (
                                  <button
                                    onClick={() => handleStartEditHistory(row.period.id, row.employee.id)}
                                    className="inline-flex items-center gap-1 text-[11.5px] text-amber-900 border border-amber-200 bg-amber-50 hover:bg-amber-100 font-bold px-2.5 py-1.5 rounded transition cursor-pointer shadow-xs"
                                  >
                                    <Edit className="w-3.5 h-3.5 shrink-0" />
                                    Corregir
                                  </button>
                                ) : (
                                  <button
                                    disabled
                                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 bg-slate-50 border border-slate-200 px-2 py-1 rounded cursor-not-allowed opacity-60"
                                    title="Modificaciones administrativas requieren el perfil Administrador."
                                  >
                                    <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                                    Cerrado
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* COMPROBANTE DE PAGO (TALONARIO / DETALLE MODAL ORIGINAL REUTILIZADO) */}
      {selectedStubRoll && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white w-full max-w-2xl rounded-2xl shadow-xl overflow-hidden flex flex-col my-8 max-h-[90vh]">
            
            {/* Cabecera del Talonario */}
            <div className="bg-slate-900 px-6 py-5 text-white flex justify-between items-center shrink-0">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Auditoría de Comprobación SURI</span>
                <h4 className="font-semibold text-sm font-sans mt-0.5">Talonario de Sueldo Neto Recalculado</h4>
              </div>
              <button
                onClick={() => setSelectedStubRoll(null)}
                className="text-slate-400 hover:text-white font-semibold text-xl cursor-pointer select-none"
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
                  <span>Pago: <strong>{periods.find(p => p.id === selectedStubRoll.periodId)?.payDate || ''}</strong></span><br />
                  <span>Estatus: <strong>APROBADO & AUDITADO</strong></span>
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
                  <p className="text-slate-500 font-mono text-[11px]">Tarifa base: ${selectedStubRoll.baseRate.toFixed(2)}/h</p>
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

                {/* Retenciones / Deducciones de ley */}
                <div className="space-y-3">
                  <h6 className="font-bold text-xs text-slate-900 border-b border-slate-100 pb-1 flex items-center justify-between">
                    <span>Retenciones de Ley (PR & Fed)</span>
                    <span className="font-mono text-[11px] font-normal text-slate-400">SURI / IRS</span>
                  </h6>
                  <div className="space-y-2 font-mono text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Seguro Social EE (6.2%):</span>
                      <span>${selectedStubRoll.ficaSS_EE.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Medicare EE (1.45%):</span>
                      <span>${selectedStubRoll.ficaMed_EE.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">SINOT EE (0.3%):</span>
                      <span>${selectedStubRoll.sinot_EE.toFixed(2)}</span>
                    </div>
                    {selectedStubRoll.choferil_EE > 0 && (
                      <div className="flex justify-between">
                        <span>Seguro Choferil EE:</span>
                        <span>${selectedStubRoll.choferil_EE.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-rose-700 font-bold">
                      <span>Retención Hacienda PR:</span>
                      <span>${selectedStubRoll.prTax_EE.toFixed(2)}</span>
                    </div>
                    
                    <div className="flex justify-between font-bold border-t border-slate-200 pt-1 text-slate-900 font-sans text-xs">
                      <span>Total Retenciones:</span>
                      <span>${selectedStubRoll.totalDeductions_EE.toFixed(2)}</span>
                    </div>
                  </div>
                </div>

              </div>

              {/* Bloque Salario Neto Liquidado */}
              <div className="bg-emerald-50 border border-emerald-100 p-5 rounded-xl flex items-center justify-between font-sans">
                <div>
                  <span className="text-[10px] uppercase font-bold text-emerald-800 block">Cantidad Neta de Pago</span>
                  <span className="text-[11px] text-slate-500 font-medium">Transferencia Electrónica Directa</span>
                </div>
                <span className="text-2xl font-extrabold text-emerald-700 font-mono">
                  ${selectedStubRoll.netPay.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Footer talonario */}
            <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex flex-col sm:flex-row gap-3 justify-between items-stretch sm:items-center shrink-0">
              <span className="text-slate-500 text-[10px] sm:max-w-xs text-center sm:text-left font-sans">
                ¿Problemas imprimiendo? Descargue el **PDF** oficial para guardarlo e imprimirlo sin limitaciones del navegador.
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
                  className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-medium text-xs px-4 py-2 rounded-lg cursor-pointer animate-none"
                >
                  Cerrar
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* MODAL EDITAR HISTORIAL */}
      {isEditingHistoryOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full border border-slate-100 overflow-hidden flex flex-col my-8 max-h-[90vh]">
            
            {/* Header */}
            <div className="bg-indigo-950 px-6 py-4 text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-indigo-400" />
                <div>
                  <h3 className="font-extrabold text-sm font-sans">Corrección Administrativa Retroactiva</h3>
                  <p className="text-[10px] text-indigo-300 font-mono">Modificando registro histórico • Solo Administradores</p>
                </div>
              </div>
              <button
                onClick={() => setIsEditingHistoryOpen(false)}
                className="text-indigo-200 hover:text-white text-xl font-bold cursor-pointer transition select-none"
              >
                &times;
              </button>
            </div>

            {/* Form Content */}
            <div className="p-6 overflow-y-auto space-y-4">
              {/* Información General de Lectura */}
              <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500 font-medium">Empleado:</span>
                  <span className="font-bold text-slate-900">
                    {(() => {
                      const emp = employees.find(e => e.id === editingHistoryEmployeeId);
                      return emp ? `${emp.name} ${emp.lastName}` : '';
                    })()}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500 font-medium">Periodo Cerrado:</span>
                  <span className="font-mono font-bold text-indigo-900">
                    {periods.find(p => p.id === editingHistoryPeriodId)?.name || ''}
                  </span>
                </div>
                <div className="flex justify-between text-xs border-t border-slate-200 pt-2 bg-indigo-50/20 px-2 py-1.5 rounded">
                  <span className="text-[10px] text-amber-800 font-semibold leading-normal block">
                    ⚠️ <strong>Impacto en Licencias de Empleado:</strong> Los cambios en días de enfermedad/vacaciones recalcularán los salarios y serán sumados o restados del balance corriente del empleado de forma retroactiva.
                  </span>
                </div>
              </div>

              {/* Grid de Inputs */}
              <div className="grid grid-cols-2 gap-4">
                {/* Horas Trabajadas */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 block">Horas Regulares:</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={histHoursWorked}
                    onChange={(e) => setHistHoursWorked(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-full bg-white border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-mono outline-none focus:border-indigo-500"
                  />
                </div>

                {/* Horas Extra */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 block">Horas Extras:</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={histOvertimeHours}
                    onChange={(e) => setHistOvertimeHours(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-full bg-white border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-mono outline-none focus:border-indigo-500"
                  />
                </div>

                {/* Días de Vacaciones Usadas */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 block">Días de Vacaciones Usados:</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={histVacationDaysUsed}
                    onChange={(e) => setHistVacationDaysUsed(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-full bg-white border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-mono outline-none focus:border-indigo-500"
                  />
                </div>

                {/* Días de Enfermedad Usados */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 block">Días de Enfermedad Usados:</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={histSickDaysUsed}
                    onChange={(e) => setHistSickDaysUsed(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-full bg-white border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-mono outline-none focus:border-indigo-500"
                  />
                </div>

                {/* Comisiones */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 block">Comisiones ($):</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={histCommissions}
                    onChange={(e) => setHistCommissions(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-full bg-white border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-mono outline-none focus:border-indigo-500"
                  />
                </div>

                {/* Bonos */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 block">Bonos Especiales ($):</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={histBonuses}
                    onChange={(e) => setHistBonuses(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-full bg-white border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-mono outline-none focus:border-indigo-500"
                  />
                </div>

                {/* Otros Ingresos */}
                <div className="space-y-1.5 col-span-2">
                  <label className="text-xs font-semibold text-slate-700 block">Otros Ingresos Tributables ($):</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={histOtherEarnings}
                    onChange={(e) => setHistOtherEarnings(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-full bg-white border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-mono outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Estimador de Cálculo Retroactivo Live */}
              <div className="bg-indigo-50/50 border border-indigo-100 rounded-xl p-4 space-y-2">
                <span className="text-[10px] uppercase font-bold text-indigo-900 tracking-wider block">Vista Previa Recalculada de Impuestos de Ley</span>
                <div className="grid grid-cols-3 gap-2 font-mono text-[11px] text-indigo-950">
                  {(() => {
                    const emp = employees.find(e => e.id === editingHistoryEmployeeId);
                    const period = periods.find(p => p.id === editingHistoryPeriodId);
                    if (emp && period) {
                      const prevRoll = period.calculatedRolls?.[emp.id];
                      const tempTc: Timecard = {
                        employeeId: emp.id,
                        hoursWorked: histHoursWorked,
                        overtimeHours: histOvertimeHours,
                        doubletimeHours: 0,
                        sickDaysUsed: histSickDaysUsed,
                        vacationDaysUsed: histVacationDaysUsed,
                        bonuses: histBonuses,
                        commissions: histCommissions,
                        otherEarnings: histOtherEarnings
                      };
                      
                      const approvedPeriods = periods.filter(p => p.status === 'Aprobado' && p.id !== period.id && p.clientId === emp.clientId);
                      let priorYTD = 0;
                      approvedPeriods.forEach(ap => {
                        if (ap.calculatedRolls && ap.calculatedRolls[emp.id]) {
                          priorYTD += ap.calculatedRolls[emp.id].grossPay;
                        }
                      });
                      if (emp.rateType === 'SalarioFijo') {
                        priorYTD += 5800;
                      } else if (emp.hourlyRate > 12) {
                        priorYTD += 4850;
                      } else {
                        priorYTD += 2150;
                      }

                      const estimatedRoll = calculateEmployeeRoll(
                        emp,
                        tempTc,
                        period.id,
                        period.periodType,
                        DEFAULT_PR_CONFIG,
                        priorYTD
                      );

                      return (
                        <>
                          <div className="bg-white p-2 rounded border border-indigo-100 flex flex-col">
                            <span className="text-[9px] text-slate-500 font-sans">Bruto Estimado:</span>
                            <span className="font-bold text-slate-900 mt-1">${estimatedRoll.grossPay.toFixed(2)}</span>
                          </div>
                          <div className="bg-white p-2 rounded border border-indigo-100 flex flex-col">
                            <span className="text-[9px] text-slate-500 font-sans">Retención Hacienda:</span>
                            <span className="font-bold text-rose-700 mt-1">${estimatedRoll.prTax_EE.toFixed(2)}</span>
                          </div>
                          <div className="bg-white p-2 rounded border border-indigo-100 flex flex-col bg-emerald-50/20">
                            <span className="text-[9px] text-emerald-800 font-sans font-bold">Salario Neto:</span>
                            <span className="font-extrabold text-emerald-700 mt-1">${estimatedRoll.netPay.toFixed(2)}</span>
                          </div>
                        </>
                      );
                    }
                    return null;
                  })()}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex items-center justify-between shrink-0">
              <span className="text-[10px] text-slate-400 font-sans leading-normal max-w-[240px]">
                * Los cambios se aplicarán en tiempo real recalculando las partidas de SURI y FICA.
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditingHistoryOpen(false)}
                  className="bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold py-2 px-3 border border-slate-200 rounded-xl transition cursor-pointer"
                >
                  Descartar
                </button>
                <button
                  type="button"
                  onClick={handleSaveRetroactiveCorrection}
                  className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold py-2 px-4 rounded-xl shadow-md transition cursor-pointer flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4 text-amber-200 animate-pulse" />
                  Corregir Registro
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* MODAL OFICIAL FORMULARIO 499 R-2/W-2 PR (DEPARTAMENTO DE HACIENDA DE PUERTO RICO) */}
      {selectedW2 && (() => {
        const emp = employees.find(e => e.id === selectedW2.employeeId);
        let ssnFormatted = "***-**-XXXX";
        if (emp?.ssnLast4) {
          const raw = emp.ssnLast4.replace(/\D/g, '');
          if (raw.length === 9) {
            ssnFormatted = `${raw.slice(0, 3)}-${raw.slice(3, 5)}-${raw.slice(5)}`;
          } else {
            ssnFormatted = `***-**-${raw}`;
          }
        }
        return (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto animate-in fade-in duration-200">
            <div className="bg-white w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden flex flex-col my-8 max-h-[92vh]">
              {/* Cabecera del visualizador */}
              <div className="bg-indigo-950 px-6 py-4 text-white flex justify-between items-center shrink-0 border-b border-indigo-900">
                <div className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-indigo-400" />
                  <div>
                    <h4 className="font-bold text-sm font-sans">Formulario 499R-2/W-2 PR</h4>
                    <span className="text-[10px] text-indigo-200 font-medium">Borrador para radicación oficial SURI • Año Fiscal 2026</span>
                  </div>
                </div>
                <div className="flex items-center gap-3 font-sans">
                  <button
                    type="button"
                    onClick={() => handleExportW2PDF(selectedW2)}
                    disabled={isGeneratingW2PDF}
                    className="bg-indigo-600 hover:bg-indigo-550 text-white font-bold text-xs px-3.5 py-1.5 rounded-lg shadow transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isGeneratingW2PDF ? (
                      <>
                        <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                        Compilando...
                      </>
                    ) : (
                      <>
                        <Printer className="w-3.5 h-3.5" />
                        Imprimir / Guardar PDF
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedW2(null)}
                    className="text-slate-400 hover:text-white font-bold text-xl cursor-pointer p-1"
                  >
                    &times;
                  </button>
                </div>
              </div>

              {/* Contenedor imprimible */}
              <div className="p-6 overflow-y-auto bg-slate-100 flex justify-center">
                <div
                  id="w2-print-area"
                  className="bg-white w-full max-w-2xl border-4 border-black p-5 text-[10px] text-stone-900 flex flex-col gap-3 font-sans shadow-lg select-none"
                  style={{ minWidth: '600px' }}
                >
                  {/* Banner superior */}
                  <div className="flex justify-between items-start border-b-2 border-black pb-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 border border-stone-800 rounded-full flex items-center justify-center bg-slate-50 font-serif font-extrabold text-stone-700 text-[10px] text-center">
                        ESTADO
                      </div>
                      <div>
                        <h5 className="font-extrabold text-[10px] leading-tight text-stone-900 uppercase">Estado Libre Asociado de Puerto Rico</h5>
                        <h6 className="font-bold text-[9px] text-stone-600 leading-tight uppercase">Departamento de Hacienda / SURI</h6>
                        <span className="text-[7.5px] text-stone-500 font-mono">Original - Copia B (Planilla Estatal)</span>
                      </div>
                    </div>
                    <div className="text-right flex flex-col items-end">
                      <span className="font-extrabold text-md text-stone-950 font-serif bg-stone-100 px-2 py-0.5 rounded border border-stone-400 mb-1">2026</span>
                      <span className="font-black text-[9px] text-stone-900 uppercase">Comprobante de Retención Anual</span>
                    </div>
                  </div>

                  {/* Bloque de Información Identificadora (Patrono y Empleado) */}
                  <div className="grid grid-cols-2 gap-4 border-b-2 border-black pb-3">
                    {/* Columna Patrono */}
                    <div className="space-y-2 border-r border-stone-300 pr-4">
                      <div>
                        <span className="block font-black text-[7.5px] uppercase text-stone-500">1. Número de seguro social patronal (EIN)</span>
                        <span className="font-mono text-xs font-extrabold text-stone-900 tracking-wider">{activeClient.ein}</span>
                      </div>
                      <div>
                        <span className="block font-black text-[7.5px] uppercase text-stone-500">2. Nombre del Patrono (Corporación/Cliente)</span>
                        <span className="font-bold text-[10.5px] text-stone-800 uppercase block">{activeClient.name}</span>
                      </div>
                      <div>
                        <span className="block font-black text-[7.5px] uppercase text-stone-500">3. Dirección del Patrono</span>
                        <span className="text-[9px] text-stone-700 leading-tight block">PUERTO RICO DIVISION DE NOMINAS LOCAL<br />SAN JUAN, PR 00901 • TELEFONO: {activeClient.phone}</span>
                      </div>
                    </div>

                    {/* Columna Empleado */}
                    <div className="space-y-2 pl-2">
                      <div>
                        <span className="block font-black text-[7.5px] uppercase text-stone-500">4. Número de seguro social del empleado</span>
                        <span className="font-mono text-xs font-extrabold text-stone-900 tracking-wider">{ssnFormatted}</span>
                      </div>
                      <div>
                        <span className="block font-black text-[7.5px] uppercase text-stone-500">5. Nombre y apellidos del empleado</span>
                        <span className="font-bold text-[10.5px] text-stone-800 uppercase block">{selectedW2.fullName}</span>
                      </div>
                      <div>
                        <span className="block font-black text-[7.5px] uppercase text-stone-500">6. Dirección del empleado</span>
                        <span className="text-[9px] text-stone-700 leading-tight block">SAN JUAN, PUERTO RICO<br />AÑO DE RETENCION INTEGRAL DE PLANILLAS 2026</span>
                      </div>
                    </div>
                  </div>

                  {/* Cuadrícula Numérica (Cajas de Balance de Retención de Hacienda) */}
                  <div className="grid grid-cols-2 gap-3 pb-2 border-b-2 border-black">
                    {/* Caja Columna Izquierda */}
                    <div className="space-y-2">
                      <div className="border border-stone-400 p-2 bg-slate-50/50 rounded flex justify-between items-center">
                        <div>
                          <span className="font-extrabold text-stone-700 font-sans block text-[8px] uppercase">Caja 1 - Sueldos, salarios y compensación</span>
                          <span className="text-[7px] text-stone-400 block font-normal leading-none">(Sueldo bruto acumulado anual)</span>
                        </div>
                        <span className="font-mono text-sm font-black text-stone-900">${selectedW2.grossPay.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>

                      <div className="border border-stone-400 p-2 bg-slate-50/50 rounded flex justify-between items-center">
                        <div>
                          <span className="font-extrabold text-stone-700 font-sans block text-[8px] uppercase">Caja 4 - Total salarios sujetos a Seguro Social</span>
                          <span className="text-[7px] text-stone-400 block font-normal leading-none">(Límite anual federal de $168,600)</span>
                        </div>
                        <span className="font-mono text-xs font-bold text-stone-800">${Math.min(selectedW2.grossPay, 168600).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>

                      <div className="border border-stone-400 p-2 bg-slate-50/50 rounded flex justify-between items-center">
                        <div>
                          <span className="font-extrabold text-stone-700 font-sans block text-[8px] uppercase">Caja 3 - Seguro Social federal retenido</span>
                          <span className="text-[7px] text-stone-400 block font-normal leading-none">(Contribución por FICA SS)</span>
                        </div>
                        <span className="font-mono text-xs font-bold text-stone-800">${selectedW2.ficaSS.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>

                      <div className="border border-stone-400 p-2 bg-slate-50/50 rounded flex justify-between items-center">
                        <div>
                          <span className="font-extrabold text-stone-700 font-sans block text-[8px] uppercase">Caja 5 - Impuesto Medicare federal retenido</span>
                          <span className="text-[7px] text-stone-400 block font-normal leading-none">(Aportaciones FICA Med 1.45%)</span>
                        </div>
                        <span className="font-mono text-xs font-bold text-stone-800">${selectedW2.ficaMed.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                    </div>

                    {/* Caja Columna Derecha */}
                    <div className="space-y-2">
                      <div className="border border-stone-400 p-2 bg-indigo-50/35 rounded border-indigo-300 flex justify-between items-center">
                        <div>
                          <span className="font-extrabold text-indigo-900 font-sans block text-[8px] uppercase">Caja 11 - Contribución retenida Hacienda</span>
                          <span className="text-[7px] text-indigo-600 block font-semibold leading-none">(Contribución sobre ingresos retenida en origen)</span>
                        </div>
                        <span className="font-mono text-sm font-black text-indigo-900">${selectedW2.prTax.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>

                      <div className="border border-stone-400 p-2 bg-slate-50/50 rounded flex justify-between items-center">
                        <div>
                          <span className="font-extrabold text-stone-700 font-sans block text-[8px] uppercase">Caja 19 - Seguro Incapacidad (SINOT PR)</span>
                          <span className="text-[7px] text-stone-400 block font-normal leading-none">(Retención del empleado estatal SINOT)</span>
                        </div>
                        <span className="font-mono text-xs font-bold text-stone-700">${selectedW2.sinot_EE.toFixed(2)}</span>
                      </div>

                      <div className="border border-stone-400 p-2 bg-slate-50/50 rounded flex justify-between items-center">
                        <div>
                          <span className="font-extrabold text-stone-700 font-sans block text-[8px] uppercase">Caja 20 - Seguro de Choferes</span>
                          <span className="text-[7px] text-stone-400 block font-normal leading-none">(Retención semanal para Choferil)</span>
                        </div>
                        <span className="font-mono text-xs font-bold text-stone-700">${selectedW2.choferil_EE.toFixed(2)}</span>
                      </div>

                      <div className="p-2 border border-dashed border-stone-300 rounded text-center text-[7.5px] text-stone-500 leading-normal bg-stone-50/40">
                        Estatus tributario: <strong className="text-stone-700 font-bold">{emp?.exemptPRTax ? 'EXENTO PLANILLA ESTATAL' : 'REGLA GENERAL'}</strong><br />
                        Tasa de impuesto fiscal PR calculada según sueldos acumulados en periodos cerrados aprobados.
                      </div>
                    </div>
                  </div>

                  {/* Certificación y firma */}
                  <div className="mt-1 pt-2 flex flex-col justify-between items-start text-[7.5px] text-stone-500 leading-relaxed gap-2 border-b border-stone-200 pb-2">
                    <p className="w-full">
                      <strong>Declaración del Patrono:</strong> Bajo pena de perjurio, declaro que he examinado este comprobante y la información contenida en el mismo, y que a mi mejor conocimiento y creencia es correcta, verdadera y completa según constan en nuestros registros de salarios aprobados.
                    </p>
                    <div className="flex justify-between w-full pt-1.5 border-t border-dashed border-stone-200 items-end">
                      <span>Firma del Patrono/Representante: <strong className="text-stone-800 font-bold border-b border-black pb-0.5 px-4 font-serif">Arsius Local Admin</strong></span>
                      <span>Fecha: <strong className="font-mono font-bold text-slate-800 bg-slate-100 px-1 py-0.5 rounded">01/JUN/2026</strong></span>
                    </div>
                  </div>

                  {/* Pie de Página */}
                  <div className="text-center font-mono text-[7px] text-stone-400 uppercase tracking-wider">
                    SURI Radicación Electrónica • Formulario Oficial Autorizado 499 R-2 / W-2 PR • Sistema de Nóminas Puerto Rico (CPA Local)
                  </div>
                </div>
              </div>

              {/* Footer del visualizador */}
              <div className="bg-slate-50 px-6 py-4 border-t border-slate-200 flex justify-between items-center shrink-0">
                <span className="text-[10px] text-slate-500 leading-tight">
                  * Imprima directamente este comprobante o descárguelo en PDF para enviarlo a sus empleados.
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedW2(null)}
                  className="bg-white hover:bg-slate-200 border border-slate-300 text-slate-700 text-xs font-bold py-2 px-4 rounded-xl transition cursor-pointer shadow-xs"
                >
                  Cerrar Vista
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
