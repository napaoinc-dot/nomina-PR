import React from 'react';
import { ShieldAlert, BookOpen, Scale, Landmark, HardHat, Info } from 'lucide-react';
import { DEFAULT_PR_CONFIG } from '../types';

export default function LawConfigurator() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-sans font-semibold text-lg text-slate-900">Legislación y Guía de Leyes Laborales PR</h2>
        <p className="text-xs text-slate-500 mt-1">
          Tabla de tasas e impuestos aplicados automáticamente por el sistema de cálculo según Hacienda y regulaciones federales vigentes en Puerto Rico.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* TABLA DE RETENCIONES Y SEGUROS GENERALES */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm space-y-4">
          <h3 className="font-semibold text-xs text-slate-700 uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 pb-2">
            <Landmark className="w-4 h-4 text-blue-500" />
            Tasas de Ley y Seguros Tributarios
          </h3>

          <div className="space-y-3.5 text-xs text-slate-600">
            {/* Seguro Social */}
            <div className="flex justify-between items-start border-b border-slate-100 pb-2.5">
              <div>
                <span className="font-semibold text-slate-800 block">FICA Seguro Social (Federal)</span>
                <span className="text-[10px] text-slate-400">Tope de ingresos anuales: ${DEFAULT_PR_CONFIG.ssWageLimit.toLocaleString()}</span>
              </div>
              <div className="text-right font-mono">
                <span className="block">EE: {(DEFAULT_PR_CONFIG.ssRate_EE * 100).toFixed(2)}%</span>
                <span className="text-slate-400">ER: {(DEFAULT_PR_CONFIG.ssRate_ER * 100).toFixed(2)}%</span>
              </div>
            </div>

            {/* Medicare */}
            <div className="flex justify-between items-start border-b border-slate-100 pb-2.5">
              <div>
                <span className="font-semibold text-slate-800 block">FICA Medicare (Federal)</span>
                <span className="text-[10px] text-slate-400">Sin tope salarial</span>
              </div>
              <div className="text-right font-mono">
                <span className="block">EE: {(DEFAULT_PR_CONFIG.medRate_EE * 100).toFixed(2)}%</span>
                <span className="text-slate-400">ER: {(DEFAULT_PR_CONFIG.medRate_ER * 100).toFixed(2)}%</span>
              </div>
            </div>

            {/* SINOT */}
            <div className="flex justify-between items-start border-b border-slate-100 pb-2.5">
              <div>
                <span className="font-semibold text-slate-800 block">Seguro de Incapacidad (SINOT PR)</span>
                <span className="text-[10px] text-slate-400">Tope de ingresos anuales: ${DEFAULT_PR_CONFIG.sinotWageLimit.toLocaleString()}</span>
              </div>
              <div className="text-right font-mono">
                <span className="block">EE: {(DEFAULT_PR_CONFIG.sinotRate_EE * 100).toFixed(2)}%</span>
                <span className="text-slate-400">ER: {(DEFAULT_PR_CONFIG.sinotRate_ER * 100).toFixed(2)}%</span>
              </div>
            </div>

            {/* Seguro Choferil */}
            <div className="flex justify-between items-start border-b border-slate-100 pb-2.5">
              <div>
                <span className="font-semibold text-slate-800 block">Seguro Choferil (PR)</span>
                <span className="text-[10px] text-slate-400">Aplica solo a conductores/choferes elegibles</span>
              </div>
              <div className="text-right font-mono">
                <span className="block">EE: ${DEFAULT_PR_CONFIG.choferilRateWeekly_EE.toFixed(2)} (Fijo semanal)</span>
                <span className="text-slate-400">ER: ${DEFAULT_PR_CONFIG.choferilRateWeekly_ER.toFixed(2)}</span>
              </div>
            </div>

            {/* FUTA */}
            <div className="flex justify-between items-start border-b border-slate-100 pb-2.5">
              <div>
                <span className="font-semibold text-slate-800 block">Desempleo Federal (FUTA)</span>
                <span className="text-[10px] text-slate-400">Tope anual: $7,000 (Costo exclusivo patronal)</span>
              </div>
              <div className="text-right font-mono">
                <span className="block text-slate-400">EE: 0.00%</span>
                <span className="text-slate-700">ER: {(DEFAULT_PR_CONFIG.futaRate_ER * 100).toFixed(2)}%</span>
              </div>
            </div>

            {/* Desempleo Estatal */}
            <div className="flex justify-between items-start">
              <div>
                <span className="font-semibold text-slate-800 block">Desempleo Estatal (PR)</span>
                <span className="text-[10px] text-slate-400">Tope anual: $7,000 (Costo exclusivo patronal)</span>
              </div>
              <div className="text-right font-mono">
                <span className="block text-slate-400">EE: 0.00%</span>
                <span className="text-slate-700">ER: {(DEFAULT_PR_CONFIG.desempleoPRRate_ER * 100).toFixed(2)}%</span>
              </div>
            </div>
          </div>
        </div>

        {/* TABLAS DE RETENCION INDIVIDUAL DE HACIENDA */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm space-y-4">
          <h3 className="font-semibold text-xs text-slate-700 uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 pb-2">
            <Scale className="w-4 h-4 text-blue-500" />
            Tablas Anuales de Retención - Hacienda PR
          </h3>

          <p className="text-xs text-slate-500">
            Fórmula de tributación individual utilizada para desglosar la contribución sobre ingresos quincenal o mensual retenida del empleado:
          </p>

          <div className="overflow-hidden border border-slate-100 rounded-lg">
            <table className="w-full text-xs text-left border-collapse font-mono">
              <thead>
                <tr className="bg-slate-50 text-[10px] text-slate-500 font-semibold uppercase border-b border-slate-100">
                  <th className="p-2">Ingreso Anualizado</th>
                  <th className="p-2 text-right">Fórmula de Retención Contribución</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-600">
                <tr>
                  <td className="p-2">Hasta $9,000</td>
                  <td className="p-2 text-right text-emerald-600 font-bold">0% (Inmune)</td>
                </tr>
                <tr>
                  <td className="p-2">De $9,001 a $25,000</td>
                  <td className="p-2 text-right">7% del exceso sobre $9,000</td>
                </tr>
                <tr>
                  <td className="p-2">De $25,001 a $41,500</td>
                  <td className="p-2 text-right">$1,120 + 11% del exceso sobre $25,000</td>
                </tr>
                <tr>
                  <td className="p-2">De $41,501 a $61,500</td>
                  <td className="p-2 text-right">$2,935 + 23% del exceso sobre $41,500</td>
                </tr>
                <tr>
                  <td className="p-2">Más de $61,500</td>
                  <td className="p-2 text-right">$7,535 + 33% del exceso sobre $61,500</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="bg-amber-50/55 border border-amber-100 p-3 rounded-lg text-[11px] text-amber-800 leading-relaxed space-y-1">
            <div className="flex gap-1.5 font-semibold items-center">
              <Info className="w-3.5 h-3.5 shrink-0 text-amber-600" /> Nota sobre Exenciones
            </div>
            <p>
              Ciertos empleados pueden declararse exentos de retención si sus ingresos no superan el mínimo fiscal o si poseen un certificado avalado por Hacienda PR, lo cual puede gestionarse activando el encasillado de exención en su expediente.
            </p>
          </div>
        </div>

      </div>

      {/* GUIA DE LICENCIAS ACUMULADAS */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm space-y-4">
        <h3 className="font-semibold text-xs text-slate-700 uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 pb-2">
          <BookOpen className="w-4 h-4 text-blue-500" />
          Acumulación Obligatoria de Licencias (Reforma Laboral PR)
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-slate-600 leading-relaxed">
          <div className="space-y-2">
            <span className="font-bold text-slate-800 block">Regla General de Horas</span>
            <p>
              Por legislación laboral, para tener derecho a acumular días de vacaciones y enfermedad en cualquier mes natural, el empleado (sea de tiempo completo o tiempo parcial) **debe trabajar al menos 115 horas** durante dicho mes.
            </p>
            <p className="text-[11px] text-slate-400">
              *Nota: El sistema evalúa proporcionalmente las horas de cada tarjeta de tiempo para activar de forma segura las acumulaciones correspondientes.*
            </p>
          </div>

          <div className="space-y-2.5">
            <span className="font-bold text-slate-800 block">Esquema de Tasas de Acumulación Mensual</span>
            <ul className="list-disc pl-4 space-y-1">
              <li>
                <strong>Ley 180-1998 (Hitos Pre-2017)</strong>: Los empleados contratados con anterioridad a la reforma acumulan de forma consolidada de **1.25 días de vacaciones** y **1.00 día de enfermedad** por mes.
              </li>
              <li>
                <strong>Ley 4-2017 (Post-Reforma)</strong>: Los nuevos empleados acumulan vacaciones de acuerdo con su antigüedad laboral:
                <ul className="list-circle pl-5 space-y-0.5 mt-1 text-[11px]">
                  <li>Año 1: 0.50 días mensualmente (6 días/año)</li>
                  <li>Años 2 a 5: 0.75 días mensualmente (9 días/año)</li>
                  <li>Años 6 a 15: 1.00 días mensualmente (12 días/año)</li>
                  <li>Más de 15 años: 1.25 días mensualmente (15 días/año)</li>
                </ul>
              </li>
              <li>Enfermedad (Post-Reforma): Se mantiene en **1.00 día mensual** uniforme para todos.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
