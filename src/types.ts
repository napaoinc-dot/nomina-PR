/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export enum Role {
  Admin = 'Admin',
  Regular = 'Regular',
}

export enum EmployeeType {
  Completo = 'Completo',
  Parcial = 'Parcial',
}

export enum RateType {
  PorHora = 'PorHora',
  SalarioFijo = 'SalarioFijo',
}

export enum LawPeriod {
  Pre2017 = 'Pre2017', // Ley 180-1998 (1.25 días v / 1 día e)
  Post2017 = 'Post2017', // Ley 4-2017 (0.5 - 1.25 días v / 1 día e)
  Custom = 'Custom',
}

export interface User {
  id: string;
  username: string;
  name: string;
  role: Role;
  password?: string; // Contraseña personalizada del usuario
  lastLogin?: string;
  clientIds?: string[]; // IDs de las empresas/clientes corporativos asignados (si Role.Regular)
}

export interface ClientCompany {
  id: string;
  name: string;
  ein: string; // Patronal ID / EIN (XX-XXXXXXX)
  industry: string;
  phone: string;
  email: string;
  active: boolean;
  createdAt: string;
}

export interface Employee {
  id: string;
  clientId: string; // Empresa/Cliente a la que pertenece
  name: string;
  lastName: string;
  ssnLast4: string;
  employeeType: EmployeeType;
  hireDate: string;
  active: boolean;
  rateType: RateType;
  hourlyRate: number; // PorHora
  monthlySalary: number; // SalarioFijo
  subjectToChoferil: boolean; // Seguro Choferil ($0.50 EE / $0.80 ER por semana)
  exemptPRTax: boolean; // Si está exento de retención de Hacienda
  lawPeriod: LawPeriod;
  yearsOfServiceRange: '1' | '2-5' | '5-15' | '15+'; // para Ley 4-2017
  vacationBalanceDays: number; // Balance acumulado de vacaciones (en días)
  sickBalanceDays: number; // Balance acumulado de enfermedad (en días)
  customVacationRateMonthly?: number; // si selecciona Custom
  customSickRateMonthly?: number; // si selecciona Custom
}

export interface Timecard {
  employeeId: string;
  hoursWorked: number;       // Horas regulares trabajadas
  overtimeHours: number;     // Horas extras (al 1.5x o 2x según contrato/ley)
  doubletimeHours: number;   // Horas dobles
  sickDaysUsed: number;      // Días de enfermedad tomados en el periodo
  vacationDaysUsed: number;  // Días de vacaciones tomados en el periodo
  bonuses: number;           // Bonos adicionales (Bono de Navidad, etc.)
  commissions: number;       // Comisiones
  otherEarnings: number;     // Otros ingresos tributables
}

export enum PeriodType {
  Semanal = 'Semanal',       // 52 periodos/año
  Bisemanal = 'Bisemanal',   // 26 periodos/año
  Quincenal = 'Quincenal',   // 24 periodos/año
  Mensual = 'Mensual',       // 12 periodos/año
}

export interface PayrollPeriod {
  id: string;
  clientId: string; // Empresa/Cliente a la que pertenece este periodo de pago
  name: string; // Ej: "Quincena 1 - Mayo 2026"
  startDate: string;
  endDate: string;
  payDate: string;
  periodType: PeriodType;
  status: 'Borrador' | 'Aprobado';
  timecards: Record<string, Timecard>; // employeeId -> Timecard
  calculatedRolls?: Record<string, CalculatedRoll>; // employeeId -> CalculatedRoll
  approvedBy?: string; // Username
  approvedDate?: string;
}

export interface CalculatedRoll {
  employeeId: string;
  periodId: string;
  employeeName: string;
  employeeType: EmployeeType;
  rateType: RateType;
  baseRate: number; // hourly rate o salary prorrateado

  // Detalle de ingresos
  regularEarnings: number;
  overtimeEarnings: number;
  doubletimeEarnings: number;
  licenciaVacacionesEarnings: number;
  licenciaEnfermedadEarnings: number;
  bonuses: number;
  commissions: number;
  otherEarnings: number;
  grossPay: number; // Total de ingresos brutos

  // Deducciones del Empleado (Deducciones de Ley PR)
  ficaSS_EE: number;      // Seguro Social (6.2%)
  ficaMed_EE: number;     // Medicare (1.45%)
  sinot_EE: number;       // SINOT Seguro Incapacidad (0.3% hasta $9,000 tope anual)
  choferil_EE: number;    // Seguro Choferil ($0.50 por semana)
  prTax_EE: number;       // Retención Contribución Hacienda PR

  totalDeductions_EE: number;
  netPay: number;         // Pago Neto (Gross - EE Deductions)

  // Aportaciones del Patrono (Costo Ocupacional / Impuestos Patronales)
  ficaSS_ER: number;      // Seguro Social (6.2%)
  ficaMed_ER: number;     // Medicare (1.45%)
  sinot_ER: number;       // SINOT Seguro Incapacidad (0.3% hasta $9,000 tope anual)
  choferil_ER: number;    // Seguro Choferil ($0.80 por semana)
  futa_ER: number;        // Desempleo Federal FUTA (0.6% de los primeros $7,000 anuales)
  desempleoPR_ER: number; // Desempleo Estatal PR (2.7% o tasa variable, tope $7,000 anuales)
  fse_ER: number;         // Fondo del Seguro del Estado (FSE) - Seguro patronal variable (ej. 2.50%)

  totalEmployerTaxes: number;
  totalPeriodEmployerCost: number; // GrossPay + totalEmployerTaxes

  // Acumulación de Licencias calculada en este periodo
  vacationAccruedDays: number;
  sickAccruedDays: number;
  vacationDaysUsed: number;
  sickDaysUsed: number;

  // Si calificó por horas para acumular (se requiere >= 115 horas en el mes o periodo correspondiente)
  qualifiedForAccrual: boolean;
}

// Configuración general de tasas y leyes patronales para PR
export interface PRPayrollConfig {
  ssRate_EE: number;        // 0.062
  ssRate_ER: number;        // 0.062
  ssWageLimit: number;      // 168600
  medRate_EE: number;       // 0.0145
  medRate_ER: number;       // 0.0145
  sinotRate_EE: number;     // 0.003
  sinotRate_ER: number;     // 0.003
  sinotWageLimit: number;   // 9000
  choferilRateWeekly_EE: number; // 0.50
  choferilRateWeekly_ER: number; // 0.80
  futaRate_ER: number;       // 0.006 (neto tras crédito estatal)
  futaWageLimit: number;     // 7000
  desempleoPRRate_ER: number; // 0.027 (fijo o configurable por experiencia)
  desempleoPRWageLimit: number; // 7000
  fseRate_ER: number;        // 0.025 (Fondo del Seguro del Estado, configurable)
}

export const DEFAULT_PR_CONFIG: PRPayrollConfig = {
  ssRate_EE: 0.062,
  ssRate_ER: 0.062,
  ssWageLimit: 168600,
  medRate_EE: 0.0145,
  medRate_ER: 0.0145,
  sinotRate_EE: 0.003,
  sinotRate_ER: 0.003,
  sinotWageLimit: 9000,
  choferilRateWeekly_EE: 0.50,
  choferilRateWeekly_ER: 0.80,
  futaRate_ER: 0.006,
  futaWageLimit: 7000,
  desempleoPRRate_ER: 0.027,
  desempleoPRWageLimit: 7000,
  fseRate_ER: 0.0250, // 2.50% tasa promedio para oficinas/comercios
};
