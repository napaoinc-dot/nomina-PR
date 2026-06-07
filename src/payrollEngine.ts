/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Employee,
  Timecard,
  PeriodType,
  CalculatedRoll,
  PRPayrollConfig,
  LawPeriod,
  RateType
} from './types';

// Obtiene la cantidad de periodos que ocurren en un año según el tipo
export function getPeriodsInYear(type: PeriodType): number {
  switch (type) {
    case PeriodType.Semanal: return 52;
    case PeriodType.Bisemanal: return 26;
    case PeriodType.Quincenal: return 24;
    case PeriodType.Mensual: return 12;
  }
}

// Obtiene la cantidad aproximada de semanas por periodo para Seguro Choferil
export function getWeeksInPeriod(type: PeriodType): number {
  switch (type) {
    case PeriodType.Semanal: return 1.0;
    case PeriodType.Bisemanal: return 2.0;
    case PeriodType.Quincenal: return 2.167;
    case PeriodType.Mensual: return 4.333;
  }
}

// Obtiene la tasa de acumulación mensual de vacaciones en días según Ley de PR
export function getMonthlyAccrualRates(employee: Employee): { vacation: number; sick: number } {
  if (employee.lawPeriod === LawPeriod.Custom) {
    return {
      vacation: employee.customVacationRateMonthly ?? 1.25,
      sick: employee.customSickRateMonthly ?? 1.0,
    };
  }

  if (employee.lawPeriod === LawPeriod.Pre2017) {
    // Ley 180-1998
    return { vacation: 1.25, sick: 1.0 };
  }

  // Ley 4-2017 (Post-2017)
  let vacationRate = 0.5;
  if (employee.yearsOfServiceRange === '2-5') {
    vacationRate = 0.75;
  } else if (employee.yearsOfServiceRange === '5-15') {
    vacationRate = 1.0;
  } else if (employee.yearsOfServiceRange === '15+') {
    vacationRate = 1.25;
  }

  return {
    vacation: vacationRate,
    sick: 1.0, // Ley 4-2017 mantiene 1 día mensual para enfermedad
  };
}

/**
 * Calcula la retención de Hacienda PR basada en las tablas anuales individuales vigentes.
 * Utiliza el método de anualización estándar para nóminas.
 */
export function calculatePRTaxWithholding(annualGross: number): number {
  if (annualGross <= 9000) {
    return 0;
  } else if (annualGross <= 25000) {
    return (annualGross - 9000) * 0.07;
  } else if (annualGross <= 41500) {
    return 1120 + (annualGross - 25000) * 0.11;
  } else if (annualGross <= 61500) {
    return 2935 + (annualGross - 41500) * 0.23;
  } else {
    return 7535 + (annualGross - 61500) * 0.33;
  }
}

/**
 * Motor para calcular detalladamente los ingresos, deducciones y costos patronales de un empleado
 * para un periodo determinado, considerando el acumulado YTD (Año al Día) previo para los topes de ley.
 * 
 * @param employee Empleado
 * @param timecard Tarjeta de tiempo actual
 * @param periodType Tipo de periodo de pago
 * @param config Parámetros y tasas vigentes de impuestos de PR y Federales
 * @param priorYtdGross Ingresos brutos acumulados del empleado previamente en el año calendario
 */
export function calculateEmployeeRoll(
  employee: Employee,
  timecard: Timecard,
  periodId: string,
  periodType: PeriodType,
  config: PRPayrollConfig,
  priorYtdGross: number = 0
): CalculatedRoll {
  const periodsInYear = getPeriodsInYear(periodType);
  const weeksCount = getWeeksInPeriod(periodType);

  // 1. Calcular Ingresos de Base y Licencias
  let baseRate = 0;
  let regularEarnings = 0;

  if (employee.rateType === RateType.PorHora) {
    baseRate = employee.hourlyRate;
    regularEarnings = timecard.hoursWorked * baseRate;
  } else {
    // Salario mensual prorrateado para el periodo
    // Salario Anual = monthlySalary * 12
    const annualSalary = employee.monthlySalary * 12;
    baseRate = annualSalary / (periodsInYear * 40); // Tasa por hora de referencia
    regularEarnings = annualSalary / periodsInYear;
  }

  // Costo por licencias tomadas (Vacaciones y Enfermedad paid leaves)
  // Para empleados por hora, los días de licencias tomadas generan ingresos a base de 8 horas/día
  let licenciaVacacionesEarnings = 0;
  let licenciaEnfermedadEarnings = 0;

  if (employee.rateType === RateType.PorHora) {
    licenciaVacacionesEarnings = timecard.vacationDaysUsed * 8 * baseRate;
    licenciaEnfermedadEarnings = timecard.sickDaysUsed * 8 * baseRate;
  } else {
    // Para asalariados fijos, se desglose el pago por licencias dentro de su salario ordinario
    // (no agrega dinero extra, a menos que sea un pago especial. Desglosamos conceptualmente)
    licenciaVacacionesEarnings = Math.min(regularEarnings, timecard.vacationDaysUsed * 8 * baseRate);
    licenciaEnfermedadEarnings = Math.min(regularEarnings - licenciaVacacionesEarnings, timecard.sickDaysUsed * 8 * baseRate);
    
    // El pago regular neto disminuye por las horas asignadas a licencias, manteniendo el mismo bruto
    regularEarnings = Math.max(0, regularEarnings - licenciaVacacionesEarnings - licenciaEnfermedadEarnings);
  }

  // 2. Ingresos Adicionales
  const overtimeEarnings = timecard.overtimeHours * baseRate * 1.5;
  const doubletimeEarnings = 0; // Eliminado de la legislación de Puerto Rico
  const bonuses = timecard.bonuses;
  const commissions = timecard.commissions;
  const otherEarnings = timecard.otherEarnings;

  // Bruto Total del Periodo
  const grossPay =
    regularEarnings +
    licenciaVacacionesEarnings +
    licenciaEnfermedadEarnings +
    overtimeEarnings +
    doubletimeEarnings +
    bonuses +
    commissions +
    otherEarnings;

  // YTD acumulado al finalizar este periodo
  const endingYtdGross = priorYtdGross + grossPay;

  // 3. Cálculos de Deducciones del Empleado (Retenciones de Ley PR)

  // A. Seguro Social (FICA SS): 6.2% de los ingresos hasta el límite
  let ficaSS_EE = 0;
  if (priorYtdGross < config.ssWageLimit) {
    const remainsSSLimit = config.ssWageLimit - priorYtdGross;
    const taxableSS = Math.min(grossPay, remainsSSLimit);
    ficaSS_EE = taxableSS * config.ssRate_EE;
  }

  // B. Medicare (FICA Med): 1.45% de todos los ingresos (sin tope)
  const ficaMed_EE = grossPay * config.medRate_EE;

  // C. SINOT (Incapacidad): 0.3% de los ingresos hasta $9,000 en el año
  let sinot_EE = 0;
  if (priorYtdGross < config.sinotWageLimit) {
    const remainsSINOTLimit = config.sinotWageLimit - priorYtdGross;
    const taxableSINOT = Math.min(grossPay, remainsSINOTLimit);
    sinot_EE = taxableSINOT * config.sinotRate_EE;
  }

  // D. Seguro Choferil: $0.50 semanales si el empleado rige bajo Seguro Choferil
  const choferil_EE = employee.subjectToChoferil ? (0.50 * weeksCount) : 0;

  // E. Retención Hacienda PR (Contribución sobre Ingresos)
  let prTax_EE = 0;
  if (!employee.exemptPRTax) {
    // Estimación anualizada
    const annualizedGross = grossPay * periodsInYear;
    const annualTax = calculatePRTaxWithholding(annualizedGross);
    prTax_EE = annualTax / periodsInYear;
  }

  const totalDeductions_EE = ficaSS_EE + ficaMed_EE + sinot_EE + choferil_EE + prTax_EE;
  const netPay = Math.max(0, grossPay - totalDeductions_EE);


  // 4. Cálculos de Aportaciones del Patrono (Impuestos y Tasas Patronales)

  // A. Seguro Social del Patrono (FICA SS ER): 6.2% hasta el límite
  let ficaSS_ER = 0;
  if (priorYtdGross < config.ssWageLimit) {
    const remainsSSLimit = config.ssWageLimit - priorYtdGross;
    const taxableSS = Math.min(grossPay, remainsSSLimit);
    ficaSS_ER = taxableSS * config.ssRate_ER;
  }

  // B. Medicare del Patrono (FICA Med ER): 1.45%
  const ficaMed_ER = grossPay * config.medRate_ER;

  // C. SINOT del Patrono (SINOT ER): 0.3% hasta $9,000 anuales
  let sinot_ER = 0;
  if (priorYtdGross < config.sinotWageLimit) {
    const remainsSINOTLimit = config.sinotWageLimit - priorYtdGross;
    const taxableSINOT = Math.min(grossPay, remainsSINOTLimit);
    sinot_ER = taxableSINOT * config.sinotRate_ER;
  }

  // D. Seguro Choferil del Patrono (Choferil ER): $0.80 por semana
  const choferil_ER = employee.subjectToChoferil ? (0.80 * weeksCount) : 0;

  // E. FUTA (Federal Unemployment): 0.6% de los primeros $7,000 en el año
  let futa_ER = 0;
  if (priorYtdGross < config.futaWageLimit) {
    const remainsFUTALimit = config.futaWageLimit - priorYtdGross;
    const taxableFUTA = Math.min(grossPay, remainsFUTALimit);
    futa_ER = taxableFUTA * config.futaRate_ER;
  }

  // F. Desempleo Estatal PR: 2.7% (o según config) de los primeros $7,000 en el año
  let desempleoPR_ER = 0;
  if (priorYtdGross < config.desempleoPRWageLimit) {
    const remainsDesempleoLimit = config.desempleoPRWageLimit - priorYtdGross;
    const taxableDesempleo = Math.min(grossPay, remainsDesempleoLimit);
    desempleoPR_ER = taxableDesempleo * config.desempleoPRRate_ER;
  }

  // G. Fondo del Seguro del Estado (FSE) - Seguro riesgo comercial (sobre bruto total)
  const fse_ER = grossPay * config.fseRate_ER;

  const totalEmployerTaxes = ficaSS_ER + ficaMed_ER + sinot_ER + choferil_ER + futa_ER + desempleoPR_ER + fse_ER;
  const totalPeriodEmployerCost = grossPay + totalEmployerTaxes;


  // 5. Acumulaciones de Licencias (Vacaciones y Enfermedad)
  // Requisito Puerto Rico: Trabajar al menos 115 horas en el mes calendario.
  // Puesto que registramos periodos, calificamos si la suma de horas (regular + extras, sin contar licencias de vacaciones o enfermedad) supera o iguala 115 horas.
  // Nota: si el periodo de pago es de duración menor a un mes (ej. semanal o bisemanal), la calificación de 115 horas se rige por el mes natural.
  // El control de si califica para el mes puede gestionarse analizando el total de horas provistas.
  // Para este periodo específico de cálculo, calcularemos si las horas trabajadas en este periodo (por ejemplo, ~160 horas para un mensual o ~80 para un quincenal)
  // cumplen la asignación proporcional, o simplemente si se cumple el requisito de horas provisto en el timecard.
  // Definiremos que un empleado califica si las horas totales trabajadas acumuladas del mes alcanzan las 115 horas.
  // Por sencillez y precisión, establecemos un campo que valora las horas provistas en la tarjeta de tiempo como referencia directa:
  // Horas del periodo que cuentan para acumular: regularHours + overtimeHours
  const totalWorkedHours = timecard.hoursWorked + timecard.overtimeHours;
  
  // Condición de calificación para este periodo:
  // Si es mensual: >= 115 horas trabajadas.
  // Si es quincenal: >= 57.5 horas de promedio en el periodo (~115 mensuales / 2).
  // Si es bisemanal: >= 53 horas en el periodo.
  // Si es semanal: >= 26.5 horas en el periodo.
  // Para flexibilidad, permitimos que califique si el total acumulado en el mes cumple, pero en este cálculo de periodo usaremos:
  let qualifiedForAccrual = false;
  if (periodType === PeriodType.Mensual && totalWorkedHours >= 115) {
    qualifiedForAccrual = true;
  } else if (periodType === PeriodType.Quincenal && totalWorkedHours >= 57.5) {
    qualifiedForAccrual = true;
  } else if (periodType === PeriodType.Bisemanal && totalWorkedHours >= 53.0) {
    qualifiedForAccrual = true;
  } else if (periodType === PeriodType.Semanal && totalWorkedHours >= 26.54) {
    qualifiedForAccrual = true;
  } else if (employee.rateType === RateType.SalarioFijo) {
    // Un empleado asalariado fijo por legislación acumula casi por defecto pues se asume jornada completa, salvo ausencias
    qualifiedForAccrual = true;
  }

  const { vacation: vRate, sick: sRate } = getMonthlyAccrualRates(employee);
  
  // Prorrateo de la acumulación mensual para el periodo
  // Ej: si semanal, acumula (tasa mensual * 12) / 52
  let vacationAccruedDays = 0;
  let sickAccruedDays = 0;

  if (qualifiedForAccrual) {
    vacationAccruedDays = (vRate * 12) / periodsInYear;
    sickAccruedDays = (sRate * 12) / periodsInYear;
  }

  return {
    employeeId: employee.id,
    periodId,
    employeeName: `${employee.name} ${employee.lastName}`,
    employeeType: employee.employeeType,
    rateType: employee.rateType,
    baseRate,

    regularEarnings: Number(regularEarnings.toFixed(2)),
    overtimeEarnings: Number(overtimeEarnings.toFixed(2)),
    doubletimeEarnings: Number(doubletimeEarnings.toFixed(2)),
    licenciaVacacionesEarnings: Number(licenciaVacacionesEarnings.toFixed(2)),
    licenciaEnfermedadEarnings: Number(licenciaEnfermedadEarnings.toFixed(2)),
    bonuses: Number(bonuses.toFixed(2)),
    commissions: Number(commissions.toFixed(2)),
    otherEarnings: Number(otherEarnings.toFixed(2)),
    grossPay: Number(grossPay.toFixed(2)),

    ficaSS_EE: Number(ficaSS_EE.toFixed(2)),
    ficaMed_EE: Number(ficaMed_EE.toFixed(2)),
    sinot_EE: Number(sinot_EE.toFixed(2)),
    choferil_EE: Number(choferil_EE.toFixed(2)),
    prTax_EE: Number(prTax_EE.toFixed(2)),
    totalDeductions_EE: Number(totalDeductions_EE.toFixed(2)),
    netPay: Number(netPay.toFixed(2)),

    ficaSS_ER: Number(ficaSS_ER.toFixed(2)),
    ficaMed_ER: Number(ficaMed_ER.toFixed(2)),
    sinot_ER: Number(sinot_ER.toFixed(2)),
    choferil_ER: Number(choferil_ER.toFixed(2)),
    futa_ER: Number(futa_ER.toFixed(2)),
    desempleoPR_ER: Number(desempleoPR_ER.toFixed(2)),
    fse_ER: Number(fse_ER.toFixed(2)),
    totalEmployerTaxes: Number(totalEmployerTaxes.toFixed(2)),
    totalPeriodEmployerCost: Number(totalPeriodEmployerCost.toFixed(2)),

    vacationAccruedDays: Number(vacationAccruedDays.toFixed(4)),
    sickAccruedDays: Number(sickAccruedDays.toFixed(4)),
    vacationDaysUsed: timecard.vacationDaysUsed,
    sickDaysUsed: timecard.sickDaysUsed,
    qualifiedForAccrual,
  };
}
