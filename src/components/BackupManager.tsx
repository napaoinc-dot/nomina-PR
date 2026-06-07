import React, { useState, useRef } from 'react';
import {
  Download,
  Upload,
  Database,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  FileJson,
  RefreshCw,
  FolderSync
} from 'lucide-react';
import { ClientCompany, Employee, PayrollPeriod, User, Role } from '../types';

interface BackupManagerProps {
  clients: ClientCompany[];
  setClients: (clients: ClientCompany[]) => void;
  employees: Employee[];
  setEmployees: (employees: Employee[]) => void;
  periods: PayrollPeriod[];
  setPeriods: (periods: PayrollPeriod[]) => void;
  users: User[];
  setUsers: (users: User[]) => void;
  currentUserRole: Role;
}

export default function BackupManager({
  clients,
  setClients,
  employees,
  setEmployees,
  periods,
  setPeriods,
  users,
  setUsers,
  currentUserRole
}: BackupManagerProps) {
  const isAdmin = currentUserRole === Role.Admin;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [notification, setNotification] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewData, setPreviewData] = useState<{
    clientsCount: number;
    employeesCount: number;
    periodsCount: number;
    usersCount: number;
    backupDate?: string;
    version?: string;
    raw: {
      clients: ClientCompany[];
      employees: Employee[];
      periods: PayrollPeriod[];
      users: User[];
    };
  } | null>(null);

  const showMsg = (text: string, type: 'success' | 'error' | 'info' = 'success') => {
    setNotification({ text, type });
    setTimeout(() => {
      setNotification((prev) => (prev?.text === text ? null : prev));
    }, 6000);
  };

  const handleCreateBackup = () => {
    try {
      const backupObj = {
        app: "Arsius Payroll",
        version: "1.2.0",
        backupDate: new Date().toISOString(),
        clients: clients,
        employees: employees,
        periods: periods,
        users: users
      };

      const dataStr = JSON.stringify(backupObj, null, 2);
      const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const exportFileDefaultName = `arsius_backup_${timestamp}.json`;

      const linkElement = document.createElement('a');
      linkElement.setAttribute('href', dataUri);
      linkElement.setAttribute('download', exportFileDefaultName);
      linkElement.click();

      showMsg('Copia de seguridad del sistema exportada con éxito. Guarde el archivo JSON en un lugar seguro.', 'success');
    } catch (error) {
      console.error(error);
      showMsg('Error al generar el archivo de respaldo.', 'error');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setPreviewData(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);

        // Validar el esquema básico
        if (!parsed || typeof parsed !== 'object') {
          showMsg('Formato de archivo inválido.', 'error');
          return;
        }

        const restoredClients = Array.isArray(parsed.clients) ? parsed.clients : [];
        const restoredEmployees = Array.isArray(parsed.employees) ? parsed.employees : [];
        const restoredPeriods = Array.isArray(parsed.periods) ? parsed.periods : [];
        const restoredUsers = Array.isArray(parsed.users) ? parsed.users : [];

        // Por lo menos una de las colecciones esenciales debe ser válida
        if (!parsed.clients && !parsed.employees && !parsed.periods) {
          showMsg('El archivo seleccionado no parece ser un respaldo válido de Arsius (faltan campos principales).', 'error');
          return;
        }

        setPreviewData({
          clientsCount: restoredClients.length,
          employeesCount: restoredEmployees.length,
          periodsCount: restoredPeriods.length,
          usersCount: restoredUsers.length,
          backupDate: parsed.backupDate,
          version: parsed.version,
          raw: {
            clients: restoredClients,
            employees: restoredEmployees,
            periods: restoredPeriods,
            users: restoredUsers
          }
        });

        showMsg('Archivo de respaldo leído con éxito. Por favor verifique el resumen de datos antes de proceder.', 'info');
      } catch (error) {
        showMsg('Error de lectura: El archivo seleccionado no tiene el formato JSON estructurado válido.', 'error');
        console.error(error);
      }
    };
    reader.readAsText(file);
  };

  const handleRestoreExecute = () => {
    if (!isAdmin) {
      showMsg('Acción denegada: Solo administradores pueden restaurar datos.', 'error');
      return;
    }

    if (!previewData) {
      showMsg('No hay datos válidos cargados para restaurar.', 'error');
      return;
    }

    const { raw } = previewData;

    // Validación extra
    if (raw.clients.length === 0 && raw.employees.length === 0) {
      showMsg('El respaldo está vacío o incompleto. No se procedió con la restauración.', 'error');
      return;
    }

    const confirmText = `¡ADVERTENCIA DE SEGURIDAD CRÍTICA!\n\nAl proceder, se SOBREESCRIBIRÁN todos los datos vigentes en el sistema:\n` +
      `- ${clients.length} empresas actuales serán reemplazadas por ${raw.clients.length}\n` +
      `- ${employees.length} empleados actuales serán reemplazados por ${raw.employees.length}\n` +
      `- ${periods.length} periodos de nómina actuales serán reemplazados por ${raw.periods.length}\n` +
      `- ${users.length} usuarios actuales serán reemplazados por ${raw.users.length}\n\n` +
      `¿Está absolutamente seguro de que desea restaurar toda la base de datos de Arsius? Esta operación borrará permanentemente la información en pantalla actual.`;

    if (window.confirm(confirmText)) {
      try {
        // Ejecutar las actualizaciones de estado
        setClients(raw.clients);
        setEmployees(raw.employees);
        setPeriods(raw.periods);
        if (raw.users && raw.users.length > 0) {
          setUsers(raw.users);
        }

        setSelectedFile(null);
        setPreviewData(null);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }

        showMsg('¡Base de Datos Restaurada Exitosamente! Todos los periodos, empresas, empleados y usuarios han sido actualizados en tiempo real.', 'success');
      } catch (err) {
        console.error(err);
        showMsg('Error inesperado durante la restauración de la base de datos.', 'error');
      }
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* CABECERA */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-slate-200/80 p-6 rounded-2xl shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shadow-inner">
            <FolderSync className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900 tracking-tight">Copia de Seguridad y Restauración</h2>
            <p className="text-xs text-slate-500 mt-0.5">Gestione y resguarde los datos maestros de Arsius: compañías, nóminas, empleados y credenciales locales.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-blue-50 border border-blue-200 text-blue-700 uppercase tracking-widest font-mono">
            Módulo Seguro
          </span>
        </div>
      </div>

      {notification && (
        <div
          className={`p-4 rounded-xl border flex items-start gap-3 text-xs shadow-sm animate-in fade-in slide-in-from-top-2 duration-200 ${
            notification.type === 'success'
              ? 'bg-emerald-50 border-emerald-200/80 text-emerald-800'
              : notification.type === 'error'
              ? 'bg-rose-50 border-rose-200/80 text-rose-800'
              : 'bg-blue-50 border-blue-200/80 text-blue-800'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : notification.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          ) : (
            <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
          )}
          <div>
            <span className="font-bold underline capitalizeblock mb-0.5 block">{notification.type === 'success' ? 'Éxito' : notification.type === 'error' ? 'Atención' : 'Información'}:</span>
            <p className="leading-relaxed font-sans">{notification.text}</p>
          </div>
        </div>
      )}

      {/* DISEÑO EN DOS TARJETAS (BENTO LAYOUT) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* EXPORTACIÓN */}
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden flex flex-col">
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5 font-sans">
              <Download className="w-4 h-4 text-blue-600" />
              1. Respaldar Todo el Sistema
            </h3>
            <span className="font-mono text-[9px] px-1.5 py-0.5 bg-slate-100 text-slate-500 rounded border border-slate-200">
              JSON format
            </span>
          </div>
          <div className="p-6 flex-grow flex flex-col justify-between">
            <div className="space-y-4">
              <p className="text-xs text-slate-500 leading-relaxed">
                Descargue un archivo comprimido de texto plano tipo <strong>JSON</strong> que contiene la copia exacta de toda la información actual en el navegador:
              </p>
              
              {/* Resumen de cantidades que se descargarán */}
              <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 space-y-2.5 font-mono text-[11px] text-slate-600">
                <div className="flex justify-between items-center">
                  <span className="flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5 text-slate-400" />
                    Empresas Clientes:
                  </span>
                  <strong className="text-slate-900 bg-slate-200/60 px-1.5 rounded">{clients.length}</strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
                    Empleados Registrados:
                  </span>
                  <strong className="text-slate-900 bg-slate-200/60 px-1.5 rounded">{employees.length}</strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="flex items-center gap-1.5">
                    <FileJson className="w-3.5 h-3.5 text-slate-400" />
                    Nóminas y Horas (Periodos):
                  </span>
                  <strong className="text-slate-900 bg-slate-200/60 px-1.5 rounded">{periods.length}</strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="flex items-center gap-1.5">
                    <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
                    Usuarios autorizados:
                  </span>
                  <strong className="text-slate-900 bg-slate-200/60 px-1.5 rounded">{users.length}</strong>
                </div>
              </div>
              <p className="text-[10px] text-amber-600 leading-tight">
                💡 Le recomendamos generar un respaldo periódico antes de realizar cambios masivos o eliminar compañías.
              </p>
            </div>

            <div className="mt-8">
              <button
                type="button"
                onClick={handleCreateBackup}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold py-3 px-4 rounded-xl transition cursor-pointer flex items-center justify-center gap-2 shadow"
              >
                <Download className="w-4 h-4" />
                Descargar Copia de Seguridad
              </button>
            </div>
          </div>
        </div>

        {/* IMPORTACIÓN (RESTAURACIÓN) */}
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden flex flex-col">
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5 font-sans">
              <Upload className="w-4 h-4 text-emerald-600" />
              2. Restaurar Base de Datos
            </h3>
            <span className="font-mono text-[9px] px-1.5 py-0.5 bg-amber-50 text-amber-700 rounded border border-amber-200">
              Cuidado
            </span>
          </div>
          <div className="p-6 flex-grow flex flex-col justify-between">
            <div className="space-y-4">
              <p className="text-xs text-slate-500 leading-relaxed">
                Suba una copia de seguridad previamente guardada (archivo <code>.json</code>) para restaurar el estado completo de la plataforma Arsius:
              </p>

              <div className="relative">
                <input
                  type="file"
                  id="backup_file_upload"
                  ref={fileInputRef}
                  accept=".json"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full border-2 border-dashed border-slate-200 hover:border-blue-400 bg-slate-50/50 hover:bg-white rounded-xl p-6 text-center cursor-pointer transition flex flex-col items-center justify-center gap-2"
                >
                  <FileJson className="w-8 h-8 text-slate-400" />
                  <span className="text-xs font-bold text-slate-700">
                    {selectedFile ? selectedFile.name : 'Seleccionar Archivo Respaldo .json'}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {selectedFile ? `${(selectedFile.size / 1024).toFixed(1)} KB` : 'Arrastre o presione para buscar desde su dispositivo'}
                  </span>
                </button>
              </div>

              {/* Vista previa del cargador si existe data */}
              {previewData && (
                <div className="bg-slate-50 border border-emerald-100 rounded-xl p-4 space-y-2 text-[11px] animate-in fade-in duration-200">
                  <div className="border-b border-slate-100 pb-1.5 mb-1.5 flex justify-between items-center">
                    <span className="text-emerald-700 font-bold flex items-center gap-1 font-sans">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Resumen de Restauración:
                    </span>
                    {previewData.backupDate && (
                      <span className="font-mono text-[9px] text-slate-400">
                        Fecha: {new Date(previewData.backupDate).toLocaleString()}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 font-mono text-slate-600">
                    <div>Empresas: <strong className="text-slate-900">{previewData.clientsCount}</strong></div>
                    <div>Empleados: <strong className="text-slate-900">{previewData.employeesCount}</strong></div>
                    <div>Periodos: <strong className="text-slate-900">{previewData.periodsCount}</strong></div>
                    <div>Usuarios: <strong className="text-slate-900">{previewData.usersCount}</strong></div>
                  </div>
                </div>
              )}

              <div className="bg-rose-50 border border-rose-100 rounded-lg p-3 text-[10px] text-rose-800 leading-tight flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <p>
                  <strong>Advertencia:</strong> El archivo restaurará las empresas, empleados, nóminas y configuraciones del periodo. Esta acción eliminará permanentemente la información en pantalla actual.
                </p>
              </div>
            </div>

            <div className="mt-8">
              <button
                type="button"
                disabled={!previewData}
                onClick={handleRestoreExecute}
                className={`w-full text-xs font-semibold py-3 px-4 rounded-xl transition flex items-center justify-center gap-2 shadow ${
                  previewData
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                    : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200 shadow-none'
                }`}
              >
                <Upload className="w-4 h-4" />
                Restaurar Base de Datos de Arsius
              </button>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
}
