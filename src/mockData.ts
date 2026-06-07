/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Employee,
  EmployeeType,
  RateType,
  LawPeriod,
  User,
  Role,
  PayrollPeriod,
  PeriodType,
  Timecard,
  CalculatedRoll,
  DEFAULT_PR_CONFIG,
  PRPayrollConfig,
  ClientCompany
} from './types';
import { calculateEmployeeRoll } from './payrollEngine';

export const SEED_USERS: User[] = [
  {
    id: 'usr-1',
    username: 'admin',
    name: 'Admin de Nómina PR',
    role: Role.Admin,
  },
  {
    id: 'usr-2',
    username: 'regular',
    name: 'Asistente de Horas (Regular)',
    role: Role.Regular,
    clientIds: ['cli-1', 'cli-3'] // Por defecto asignado a dos empresas de demostración
  }
];

export const SEED_CLIENTS: ClientCompany[] = [
  {
    id: 'cli-1',
    name: 'Supermercados El Pueblo',
    ein: '66-0123456',
    industry: 'Venta al por menor (Retail)',
    phone: '787-721-1234',
    email: 'nominas@elpueblo.com',
    active: true,
    createdAt: '2026-01-10T12:00:00Z'
  },
  {
    id: 'cli-2',
    name: 'Caribe Tech Solutions LLC',
    ein: '66-7890123',
    industry: 'Tecnología',
    phone: '787-754-5678',
    email: 'hr@caribetech.com',
    active: true,
    createdAt: '2026-03-15T09:30:00Z'
  },
  {
    id: 'cli-3',
    name: 'Ferretería San Antón',
    ein: '66-4567890',
    industry: 'Construcción y Ferretería',
    phone: '939-234-5678',
    email: 'contabilidad@sananton.com',
    active: true,
    createdAt: '2026-04-01T14:00:00Z'
  }
];

export const SEED_EMPLOYEES: Employee[] = [
  {
    id: 'emp-1',
    clientId: 'cli-1', // Supermercados El Pueblo
    name: 'Luis',
    lastName: 'Rivera Santiago',
    ssnLast4: '4512',
    employeeType: EmployeeType.Completo,
    hireDate: '2018-03-10',
    active: true,
    rateType: RateType.PorHora,
    hourlyRate: 15.50,
    monthlySalary: 0,
    subjectToChoferil: true, // Chofer repartidor
    exemptPRTax: false,
    lawPeriod: LawPeriod.Post2017,
    yearsOfServiceRange: '5-15', // 1.0 día vacación por mes
    vacationBalanceDays: 14.50,
    sickBalanceDays: 9.00
  },
  {
    id: 'emp-2',
    clientId: 'cli-1', // Supermercados El Pueblo
    name: 'Carmen',
    lastName: 'Meléndez Colón',
    ssnLast4: '8834',
    employeeType: EmployeeType.Completo,
    hireDate: '2015-06-01',
    active: true,
    rateType: RateType.SalarioFijo,
    hourlyRate: 0,
    monthlySalary: 3800.00, // $3800 al mes
    subjectToChoferil: false,
    exemptPRTax: false,
    lawPeriod: LawPeriod.Pre2017, // Ley 180-1998 (1.25 vacación)
    yearsOfServiceRange: '15+',
    vacationBalanceDays: 22.25,
    sickBalanceDays: 15.50
  },
  {
    id: 'emp-3',
    clientId: 'cli-1', // Supermercados El Pueblo
    name: 'Roberto',
    lastName: 'Ortiz Delgado',
    ssnLast4: '2299',
    employeeType: EmployeeType.Parcial,
    hireDate: '2021-11-15',
    active: true,
    rateType: RateType.PorHora,
    hourlyRate: 11.25,
    monthlySalary: 0,
    subjectToChoferil: false,
    exemptPRTax: true, // Autoexento por bajos ingresos o reclamación
    lawPeriod: LawPeriod.Post2017,
    yearsOfServiceRange: '2-5', // 0.75 días vacación
    vacationBalanceDays: 5.75,
    sickBalanceDays: 6.25
  },
  {
    id: 'emp-4',
    clientId: 'cli-1', // Supermercados El Pueblo
    name: 'Sofía',
    lastName: 'Torres Morales',
    ssnLast4: '3104',
    employeeType: EmployeeType.Completo,
    hireDate: '2025-01-20',
    active: true,
    rateType: RateType.PorHora,
    hourlyRate: 18.00,
    monthlySalary: 0,
    subjectToChoferil: true, // Conductora autorizada
    exemptPRTax: false,
    lawPeriod: LawPeriod.Post2017,
    yearsOfServiceRange: '1', // 0.5 días vacación
    vacationBalanceDays: 3.50,
    sickBalanceDays: 4.00
  },
  {
    id: 'emp-5',
    clientId: 'cli-2', // Caribe Tech Solutions LLC
    name: 'Carlos',
    lastName: 'Vázquez Ruiz',
    ssnLast4: '9021',
    employeeType: EmployeeType.Completo,
    hireDate: '2010-09-05',
    active: false, // Inactivo/Terminado
    rateType: RateType.SalarioFijo,
    hourlyRate: 0,
    monthlySalary: 2900.00,
    subjectToChoferil: false,
    exemptPRTax: false,
    lawPeriod: LawPeriod.Pre2017,
    yearsOfServiceRange: '15+',
    vacationBalanceDays: 0,
    sickBalanceDays: 0
  }
];

// Genera un conjunto de datos iniciales precargados de nómina correspondientes a periodos previos aprobados en 2026
// para tener datos acumulados YTD reales y consistentes.
export function generateSeedPeriods(): PayrollPeriod[] {
  const employees = SEED_EMPLOYEES.filter(e => e.active && e.clientId === 'cli-1');
  const config = DEFAULT_PR_CONFIG;

  // Periodo 1: Quincena 1 - Mayo 2026 (Aprobado)
  const p1: PayrollPeriod = {
    id: 'period-2026-05-q1',
    clientId: 'cli-1',
    name: 'Quincena 1 - Mayo 2026',
    startDate: '2026-05-01',
    endDate: '2026-05-15',
    payDate: '2026-05-15',
    periodType: PeriodType.Quincenal,
    status: 'Aprobado',
    timecards: {
      'emp-1': { employeeId: 'emp-1', hoursWorked: 80, overtimeHours: 4, doubletimeHours: 0, sickDaysUsed: 0, vacationDaysUsed: 0, bonuses: 0, commissions: 150, otherEarnings: 0 },
      'emp-2': { employeeId: 'emp-2', hoursWorked: 80, overtimeHours: 0, doubletimeHours: 0, sickDaysUsed: 1, vacationDaysUsed: 0, bonuses: 0, commissions: 0, otherEarnings: 0 },
      'emp-3': { employeeId: 'emp-3', hoursWorked: 45, overtimeHours: 0, doubletimeHours: 0, sickDaysUsed: 0, vacationDaysUsed: 0, bonuses: 0, commissions: 0, otherEarnings: 0 },
      'emp-4': { employeeId: 'emp-4', hoursWorked: 80, overtimeHours: 8, doubletimeHours: 2, sickDaysUsed: 0, vacationDaysUsed: 2, bonuses: 0, commissions: 0, otherEarnings: 0 }
    },
    approvedBy: 'admin',
    approvedDate: '2026-05-15T18:00:00Z'
  };

  // Periodo 2: Quincena 2 - Mayo 2026 (Draft)
  const p2: PayrollPeriod = {
    id: 'period-2026-05-q2',
    clientId: 'cli-1',
    name: 'Quincena 2 - Mayo 2026 (Borrador actual)',
    startDate: '2026-05-16',
    endDate: '2026-05-31',
    payDate: '2026-05-30',
    periodType: PeriodType.Quincenal,
    status: 'Borrador',
    timecards: {
      'emp-1': { employeeId: 'emp-1', hoursWorked: 80, overtimeHours: 0, doubletimeHours: 0, sickDaysUsed: 0, vacationDaysUsed: 0, bonuses: 0, commissions: 200, otherEarnings: 0 },
      'emp-2': { employeeId: 'emp-2', hoursWorked: 80, overtimeHours: 0, doubletimeHours: 0, sickDaysUsed: 0, vacationDaysUsed: 3, bonuses: 0, commissions: 0, otherEarnings: 0 },
      'emp-3': { employeeId: 'emp-3', hoursWorked: 50, overtimeHours: 0, doubletimeHours: 0, sickDaysUsed: 1, vacationDaysUsed: 0, bonuses: 0, commissions: 0, otherEarnings: 0 },
      'emp-4': { employeeId: 'emp-4', hoursWorked: 76, overtimeHours: 2, doubletimeHours: 0, sickDaysUsed: 0, vacationDaysUsed: 0, bonuses: 100, commissions: 0, otherEarnings: 0 }
    }
  };

  const estimatedInitialYtd: Record<string, number> = {
    'emp-1': 4800,
    'emp-2': 5800,
    'emp-3': 2500,
    'emp-4': 5200
  };

  const rolls_p1: Record<string, CalculatedRoll> = {};
  for (const emp of employees) {
    const timecard = p1.timecards[emp.id];
    if (timecard) {
      const priorYtd = estimatedInitialYtd[emp.id] || 0;
      rolls_p1[emp.id] = calculateEmployeeRoll(
        emp,
        timecard,
        p1.id,
        p1.periodType,
        config,
        priorYtd
      );
    }
  }
  p1.calculatedRolls = rolls_p1;

  return [p1, p2];
}

// Inicializa las bases de datos de localStorage con los seeds adecuados si es la primera vez
export function getStoredData<T>(key: string, defaultSeed: T): T {
  const item = localStorage.getItem(key);
  if (item) {
    try {
      return JSON.parse(item) as T;
    } catch (e) {
      console.error(`Error de parsing en localStorage para la llave ${key}`, e);
    }
  }
  // Si no existe, guardar el seed
  localStorage.setItem(key, JSON.stringify(defaultSeed));
  return defaultSeed;
}

export function saveStoredData<T>(key: string, data: T): void {
  localStorage.setItem(key, JSON.stringify(data));
}
