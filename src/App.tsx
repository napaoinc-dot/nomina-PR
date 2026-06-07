import React, { useState, useEffect } from 'react';
import {
  Users,
  Clock,
  Briefcase,
  ChevronRight,
  TrendingUp,
  FileText,
  Scaling,
  LogOut,
  ShieldCheck,
  Percent,
  Calendar,
  Layers,
  CheckCircle,
  Database,
  FolderSync,
  Menu,
  X
} from 'lucide-react';

// Tipos, Seeds y utilidades
import { Employee, PayrollPeriod, Role, User, ClientCompany } from './types';
import { getStoredData, saveStoredData, SEED_EMPLOYEES, generateSeedPeriods, SEED_CLIENTS, SEED_USERS } from './mockData';

// Componentes modulares
import LoginScreen from './components/LoginScreen';
import EmployeeManager from './components/EmployeeManager';
import TimecardEntry from './components/TimecardEntry';
import PayrollRunner from './components/PayrollRunner';
import ComplianceReports from './components/ComplianceReports';
import LawConfigurator from './components/LawConfigurator';
import ClientManager from './components/ClientManager';
import BackupManager from './components/BackupManager';
import ArsiusLogo from './components/ArsiusLogo';

export default function App() {
  // 1. Estado de Sesión / Autenticación
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    return getStoredData<User | null>('pr_payroll_current_user', null);
  });

  const [users, setUsers] = useState<User[]>(() => {
    return getStoredData<User[]>('pr_payroll_users', SEED_USERS);
  });

  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Obtener el objeto de usuario activo fresco del listado (permite actualización de permisos en caliente)
  const activeUserFresh = currentUser
    ? (users.find(u => u.id === currentUser.id) || currentUser)
    : null;

  const isAdmin = activeUserFresh?.role === Role.Admin;

  // 2. Estado de Datos Principales de los Clientes Corporativos
  const [clients, setClients] = useState<ClientCompany[]>(() => {
    return getStoredData<ClientCompany[]>('pr_payroll_clients', SEED_CLIENTS);
  });

  const [activeClientId, setActiveClientId] = useState<string>(() => {
    const stored = localStorage.getItem('pr_payroll_active_client_id');
    if (stored) return stored;
    return SEED_CLIENTS[0]?.id || '';
  });

  // Filtrar clientes permitidos según el perfil del usuario activo (Multiempresa)
  const allowedClients = clients.filter((c) =>
    activeUserFresh && (
      activeUserFresh.role === Role.Admin || 
      (activeUserFresh.clientIds && activeUserFresh.clientIds.includes(c.id))
    )
  );

  // 3. Estado de Datos Principales del Sistema
  const [employees, setEmployees] = useState<Employee[]>(() => {
    return getStoredData<Employee[]>('pr_payroll_employees', SEED_EMPLOYEES);
  });

  const [periods, setPeriods] = useState<PayrollPeriod[]>(() => {
    return getStoredData<PayrollPeriod[]>('pr_payroll_periods', generateSeedPeriods());
  });

  // 4. Estatus de selección de Periodo Activo
  const [activePeriodId, setActivePeriodId] = useState<string | null>(() => {
    const stored = localStorage.getItem('pr_payroll_active_period_id');
    if (stored) return stored;
    
    // Fallback: Tomar el primer borrador disponible para el cliente activo
    const defaultPeriods = generateSeedPeriods();
    const draft = defaultPeriods.find(p => p.status === 'Borrador' && p.clientId === (SEED_CLIENTS[0]?.id || '')) || defaultPeriods[0];
    return draft ? draft.id : null;
  });

  // 5. Estatus de Navegación de Pestañas (Tabs)
  const [activeTab, setActiveTab] = useState<string>(() => {
    // Si es usuario regular, por defecto ver Tarjetas de Horas
    const storedUser = localStorage.getItem('pr_payroll_current_user');
    if (storedUser) {
      try {
        const u = JSON.parse(storedUser) as User;
        return 'horas';
      } catch (e) {}
    }
    return 'horas';
  });

  // Efecto para sincronizar el usuario en LocalStorage
  useEffect(() => {
    saveStoredData('pr_payroll_current_user', currentUser);
    if (currentUser) {
      // Ajustar tab sugerido al cambiar rol
      setActiveTab('horas');
    }
  }, [currentUser]);

  // Sincronizar Clientes Corporativos
  useEffect(() => {
    saveStoredData('pr_payroll_clients', clients);
  }, [clients]);

  // Sincronizar Usuarios del Portal
  useEffect(() => {
    saveStoredData('pr_payroll_users', users);
  }, [users]);

  // Asegurar que el Cliente Activo seleccionado es legítimo y accesible para el usuario ingresado
  useEffect(() => {
    if (activeUserFresh) {
      const allowed = clients.filter((c) =>
        activeUserFresh.role === Role.Admin || 
        (activeUserFresh.clientIds && activeUserFresh.clientIds.includes(c.id))
      );
      if (allowed.length > 0) {
        // Si el id de cliente activo no está entre las empresas permitidas de este usuario,
        // reubicar automáticamente al primer cliente permitido comercialmente activo.
        const activeAndAllowed = allowed.find((c) => c.id === activeClientId && c.active);
        if (!activeAndAllowed) {
          const fallbackClient = allowed.find((c) => c.active) || allowed[0];
          setActiveClientId(fallbackClient.id);

          // E intentar sintonizar el periodo activo correcto
          const clientPeriods = periods.filter((p) => p.clientId === fallbackClient.id);
          const firstDraft = clientPeriods.find((p) => p.status === 'Borrador') || clientPeriods[0];
          if (firstDraft) {
            setActivePeriodId(firstDraft.id);
          } else {
            setActivePeriodId(null);
          }
        }
      }
    }
  }, [activeUserFresh, activeClientId, clients, periods]);

  useEffect(() => {
    if (activeClientId) {
      localStorage.setItem('pr_payroll_active_client_id', activeClientId);
    } else {
      localStorage.removeItem('pr_payroll_active_client_id');
    }
  }, [activeClientId]);

  // Efectos de sincronización con LocalStorage para persistencia de "Archivo Local Seguro"
  useEffect(() => {
    saveStoredData('pr_payroll_employees', employees);
  }, [employees]);

  useEffect(() => {
    saveStoredData('pr_payroll_periods', periods);
  }, [periods]);

  useEffect(() => {
    if (activePeriodId) {
      localStorage.setItem('pr_payroll_active_period_id', activePeriodId);
    } else {
      localStorage.removeItem('pr_payroll_active_period_id');
    }
  }, [activePeriodId]);

  // Manejo de Cierre de Sesión
  const handleLogout = () => {
    setShowLogoutConfirm(true);
  };

  const executeLogout = () => {
    setCurrentUser(null);
    setShowLogoutConfirm(false);
  };

  // Buscar el objeto de periodo activo según la selección del ID y el Cliente Activo
  const getActivePeriodObject = (): PayrollPeriod | null => {
    if (!activePeriodId) return null;
    const found = periods.find((p) => p.id === activePeriodId);
    if (found && found.clientId === activeClientId) return found;
    return null;
  };

  const activePeriodObj = getActivePeriodObject();

  // Si no hay usuario autenticado, renderizar Login
  if (!currentUser) {
    return <LoginScreen onLoginSuccess={(user) => setCurrentUser(user)} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800 antialiased">
      
      {/* 1. CABECERA INSTITUCIONAL */}
      <header className="bg-slate-900 text-white border-b border-slate-800 shrink-0 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between">
          
          {/* Logo y título */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsMobileMenuOpen(true)}
              className="md:hidden p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition shrink-0 cursor-pointer"
              title="Abrir menú de navegación"
            >
              <Menu className="w-5.5 h-5.5" />
            </button>
            <ArsiusLogo variant="horizontal" theme="dark" size="sm" />
          </div>

          {/* Información del perfil de usuario y rol */}
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-xs font-semibold text-slate-200">{currentUser.name}</span>
              <span className="text-[9px] font-mono text-slate-400 mt-0.5 flex items-center justify-end gap-1">
                <ShieldCheck className="w-3 h-3 text-blue-400" />
                Rol: <span className={isAdmin ? 'text-blue-300 font-bold' : 'text-amber-400 font-bold'}>{currentUser.role}</span>
              </span>
            </div>

            {/* Separador */}
            <div className="hidden sm:block w-px h-8 bg-slate-800"></div>

            {/* Botón Logout */}
            <button
              onClick={handleLogout}
              className="px-3 py-1.5 text-xs text-rose-400 hover:text-white bg-slate-800/80 hover:bg-rose-600 border border-slate-700 hover:border-rose-500 rounded-lg transition-all duration-200 flex items-center gap-1.5 cursor-pointer font-semibold shadow-inner"
              title="Cerrar Sesión Activa"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Cerrar Sesión</span>
            </button>
          </div>

        </div>
      </header>

      {/* MENU MOVIL (DRAWER) */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex" id="mobile_drawer_container">
          {/* Backdrop con desenfoque suave */}
          <div 
            onClick={() => setIsMobileMenuOpen(false)}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity duration-300 animate-in fade-in"
          />
          
          {/* Panel Lateral del Menú */}
          <div className="relative flex flex-col w-full max-w-xs bg-white h-full shadow-2xl p-5 border-r border-slate-200/80 transition-transform duration-300 ease-out z-10 animate-in slide-in-from-left">
            {/* Cabecera de la Barra Lateral */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
              <ArsiusLogo variant="horizontal" theme="light" size="sm" />
              <button
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition shrink-0 cursor-pointer"
                aria-label="Cerrar menú"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Selector del Cliente Corporativo en Móvil */}
            <div className="bg-slate-50 border border-slate-150 rounded-xl p-3 mb-4 space-y-2">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-blue-700 block">
                Cliente Activo:
              </span>
              <select
                value={activeClientId}
                onChange={(e) => {
                  const cid = e.target.value;
                  setActiveClientId(cid);
                  // Seleccionar el primer periodo borrador de este cliente si lo hay
                  const clientPeriods = periods.filter(p => p.clientId === cid);
                  const draft = clientPeriods.find(p => p.status === 'Borrador') || clientPeriods[0];
                  if (draft) {
                    setActivePeriodId(draft.id);
                  } else {
                    setActivePeriodId(null);
                  }
                  setIsMobileMenuOpen(false);
                }}
                className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 outline-none font-bold cursor-pointer"
              >
                {allowedClients.map((c) => (
                  <option key={c.id} value={c.id} disabled={!c.active}>
                    {c.name} {c.active ? '' : '(Inactivo)'}
                  </option>
                ))}
              </select>
            </div>

            {/* Enlaces de Secciones de Navegación */}
            <nav className="space-y-1.5 flex-grow overflow-y-auto pr-1">
              {isAdmin && (
                <>
                  <button
                    onClick={() => {
                      setActiveTab('clientes');
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-xs font-semibold px-4 py-3 rounded-xl flex items-center gap-3 transition cursor-pointer ${
                      activeTab === 'clientes'
                        ? 'bg-blue-50 text-blue-700 font-bold border-l-4 border-blue-600'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Database className="w-4 h-4 text-blue-600 shrink-0" />
                    Empresas Clientes
                  </button>

                  <button
                    onClick={() => {
                      setActiveTab('backup');
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-xs font-semibold px-4 py-3 rounded-xl flex items-center gap-3 transition cursor-pointer ${
                      activeTab === 'backup'
                        ? 'bg-blue-50 text-blue-700 font-bold border-l-4 border-blue-600'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <FolderSync className="w-4 h-4 text-blue-600 shrink-0" />
                    Respaldo y Restaurar
                  </button>
                </>
              )}

              <button
                onClick={() => {
                  setActiveTab('horas');
                  setIsMobileMenuOpen(false);
                }}
                className={`w-full text-xs font-semibold px-4 py-3 rounded-xl flex items-center gap-3 transition cursor-pointer ${
                  activeTab === 'horas'
                    ? 'bg-blue-50 text-blue-700 font-bold border-l-4 border-blue-600'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Clock className="w-4 h-4 text-slate-500 shrink-0" />
                Control de Tiempos
              </button>

              <button
                onClick={() => {
                  setActiveTab('colaboradores');
                  setIsMobileMenuOpen(false);
                }}
                className={`w-full text-xs font-semibold px-4 py-3 rounded-xl flex items-center gap-3 transition cursor-pointer ${
                  activeTab === 'colaboradores'
                    ? 'bg-blue-50 text-blue-700 font-bold border-l-4 border-blue-600'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Users className="w-4 h-4 text-slate-500 shrink-0" />
                Empleados
              </button>

              <button
                onClick={() => {
                  setActiveTab('nominas');
                  setIsMobileMenuOpen(false);
                }}
                className={`w-full text-xs font-semibold px-4 py-3 rounded-xl flex items-center gap-3 transition cursor-pointer ${
                  activeTab === 'nominas'
                    ? 'bg-blue-50 text-blue-700 font-bold border-l-4 border-blue-600'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Briefcase className="w-4 h-4 text-slate-500 shrink-0" />
                Procesar Nóminas
              </button>

              <button
                onClick={() => {
                  setActiveTab('reportes');
                  setIsMobileMenuOpen(false);
                }}
                className={`w-full text-xs font-semibold px-4 py-3 rounded-xl flex items-center gap-3 transition cursor-pointer ${
                  activeTab === 'reportes'
                    ? 'bg-blue-50 text-blue-700 font-bold border-l-4 border-blue-600'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <FileText className="w-4 h-4 text-slate-500 shrink-0" />
                Cumplimiento Hacienda
              </button>

              <button
                onClick={() => {
                  setActiveTab('leyes');
                  setIsMobileMenuOpen(false);
                }}
                className={`w-full text-xs font-semibold px-4 py-3 rounded-xl flex items-center gap-3 transition cursor-pointer ${
                  activeTab === 'leyes'
                    ? 'bg-blue-50 text-blue-700 font-bold border-l-4 border-blue-600'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Percent className="w-4 h-4 text-slate-500 shrink-0" />
                Tabla de Leyes PR
              </button>
            </nav>

            {/* Logout y Perfil en Drawer */}
            <div className="border-t border-slate-100 pt-4 mt-auto">
              <div className="bg-slate-50 border border-slate-150 rounded-xl p-3 mb-3">
                <span className="text-[9px] font-mono text-slate-400 block uppercase font-bold tracking-widest">Usuario Conectado:</span>
                <span className="text-xs font-extrabold text-slate-800 block truncate">{currentUser.name}</span>
                <span className="text-[10px] font-semibold text-blue-600 uppercase mt-0.5 block">{currentUser.role === Role.Admin ? 'Administrador' : 'Gestor de Cliente'}</span>
              </div>
              <button
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  handleLogout();
                }}
                className="w-full text-xs font-bold text-rose-600 hover:text-white bg-rose-50 hover:bg-rose-600 border border-rose-200 py-2.5 rounded-xl transition flex items-center justify-center gap-2 cursor-pointer shadow-sm"
              >
                <LogOut className="w-4 h-4" />
                Cerrar Sesión Activa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. SUB-BARRA DE PERIOSO SELECCIONADO Y SELECCION DE CLIENTE */}
      <section className="bg-white border-b border-slate-200/80 px-4 md:px-6 py-3 shrink-0 shadow-sm">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          
          <div className="flex flex-wrap items-center gap-y-2 gap-x-4">
            {/* Selector de Cliente Corporativo Global */}
            <div className="flex items-center gap-2">
              <span className="bg-blue-50 text-blue-700 text-[10px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded border border-blue-200 shrink-0">
                Cliente Activo:
              </span>
              <select
                value={activeClientId}
                onChange={(e) => {
                  const cid = e.target.value;
                  setActiveClientId(cid);
                  // Seleccionar el primer periodo borrador de este cliente si lo hay
                  const clientPeriods = periods.filter(p => p.clientId === cid);
                  const draft = clientPeriods.find(p => p.status === 'Borrador') || clientPeriods[0];
                  if (draft) {
                    setActivePeriodId(draft.id);
                  } else {
                    setActivePeriodId(null);
                  }
                }}
                className="text-xs text-slate-800 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg px-2.5 py-1 outline-none font-bold cursor-pointer transition focus:border-blue-500"
              >
                {allowedClients.map((c) => (
                  <option key={c.id} value={c.id} disabled={!c.active}>
                    {c.name} {c.active ? '' : '(Inactivo)'}
                  </option>
                ))}
              </select>
            </div>

            {/* Separador vertical en desktop */}
            <div className="hidden md:block w-px h-4 bg-slate-200 shrink-0"></div>

            <div className="flex items-center gap-2 text-xs">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span>
              <span className="text-slate-500 font-medium">Periodo de Nómina:</span>
              {activePeriodObj ? (
                <span className="font-semibold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                  {activePeriodObj.name} ({activePeriodObj.status})
                </span>
              ) : (
                <span className="text-rose-600 font-bold bg-rose-50 border border-rose-100 px-2 py-0.5 rounded">
                  Ninguno (Vaya a Procesar Nóminas)
                </span>
              )}
            </div>
          </div>
          
          <div className="text-[11px] text-slate-400 flex items-center gap-1.5 self-start md:self-auto">
            <Database className="w-3.5 h-3.5 text-slate-400" />
            <span>Consolidación local • Arsius</span>
          </div>
        </div>
      </section>

      {/* 3. CONTENIDO PRINCIPAL CON DISEÑO DE RHYTHM & NEGATIVE SPACE */}
      <main className="grow max-w-7xl w-full mx-auto p-4 md:p-6 flex flex-col md:flex-row gap-6">
        
        {/* SIDEBAR DE CONTROL DE PESTAÑAS (FÁCIL Y RESPONSIVO) */}
        <aside className="w-full md:w-60 md:shrink-0 flex flex-row md:flex-col overflow-x-auto md:overflow-visible gap-1.5 border-b md:border-b-0 md:border-r border-slate-200 pb-3 md:pb-0 md:pr-4 h-fit sticky top-20">
          
          {/* TAB 0 (ADMIN): EMPRESAS CLIENTES - NUEVO */}
          {isAdmin && (
            <>
              <button
                onClick={() => setActiveTab('clientes')}
                className={`w-auto md:w-full whitespace-nowrap text-xs font-semibold px-4 py-2.5 rounded-lg flex items-center gap-2.5 transition shrink-0 cursor-pointer ${
                  activeTab === 'clientes'
                    ? 'bg-blue-50 text-blue-700 font-bold border-l-2 border-blue-600'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Database className="w-4 h-4 shrink-0 text-blue-600" />
                Empresas Clientes
              </button>

              <button
                onClick={() => setActiveTab('backup')}
                className={`w-auto md:w-full whitespace-nowrap text-xs font-semibold px-4 py-2.5 rounded-lg flex items-center gap-2.5 transition shrink-0 cursor-pointer ${
                  activeTab === 'backup'
                    ? 'bg-blue-50 text-blue-700 font-bold border-l-2 border-blue-600'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <FolderSync className="w-4 h-4 shrink-0 text-blue-600" />
                Respaldo y Restaurar
              </button>
            </>
          )}

          {/* TAB 1: CONTROL DE HORAS (TIEMPOS) - ACCESIBLE POR AMBOS ROLES */}
          <button
            onClick={() => setActiveTab('horas')}
            className={`w-auto md:w-full whitespace-nowrap text-xs font-semibold px-4 py-2.5 rounded-lg flex items-center gap-2.5 transition shrink-0 cursor-pointer ${
              activeTab === 'horas'
                ? 'bg-blue-50 text-blue-700 font-bold border-l-2 border-blue-600'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Clock className="w-4 h-4 shrink-0" />
            Control de Tiempos
          </button>

          {/* TAB 2: EMPLEADOS - ACCESIBLE POR AMBOS (EDITABLE POR ADMIN) */}
          <button
            onClick={() => setActiveTab('colaboradores')}
            className={`w-auto md:w-full whitespace-nowrap text-xs font-semibold px-4 py-2.5 rounded-lg flex items-center gap-2.5 transition shrink-0 cursor-pointer ${
              activeTab === 'colaboradores'
                ? 'bg-blue-50 text-blue-700 font-bold border-l-2 border-blue-600'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            Empleados
          </button>

          {/* TAB 3: CALCULAR NÓMINAS - ACCESIBLE POR AMBOS ROLES */}
          <button
            onClick={() => setActiveTab('nominas')}
            className={`w-auto md:w-full whitespace-nowrap text-xs font-semibold px-4 py-2.5 rounded-lg flex items-center gap-2.5 transition shrink-0 cursor-pointer ${
              activeTab === 'nominas'
                ? 'bg-blue-50 text-blue-700 font-bold border-l-2 border-blue-600'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Briefcase className="w-4 h-4 shrink-0" />
            Procesar Nóminas
          </button>

          {/* TAB 4: REPORTES INTEGRACIÓN - ACCESIBLE POR AMBOS ROLES */}
          <button
            onClick={() => setActiveTab('reportes')}
            className={`w-auto md:w-full whitespace-nowrap text-xs font-semibold px-4 py-2.5 rounded-lg flex items-center gap-2.5 transition shrink-0 cursor-pointer ${
              activeTab === 'reportes'
                ? 'bg-blue-50 text-blue-700 font-bold border-l-2 border-blue-600'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <FileText className="w-4 h-4 shrink-0" />
            Cumplimiento Hacienda
          </button>

          {/* TAB 5: GUIA DE LEYES - ACCESIBLE POR TODOS */}
          <button
            onClick={() => setActiveTab('leyes')}
            className={`w-auto md:w-full whitespace-nowrap text-xs font-semibold px-4 py-2.5 rounded-lg flex items-center gap-2.5 transition shrink-0 cursor-pointer ${
              activeTab === 'leyes'
                ? 'bg-blue-50 text-blue-700 font-bold border-l-2 border-blue-600'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Percent className="w-4 h-4 shrink-0" />
            Tabla de Leyes PR
          </button>

          {/* SECCIÓN ESPECIAL DE SESIÓN / LOGOFF - VISIBLE EN SIDEBAR DESKTOP */}
          <div className="hidden md:flex flex-col mt-6 pt-6 border-t border-slate-200/80 space-y-3">
            <div className="bg-slate-50 border border-slate-200/60 rounded-xl p-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-slate-900 border border-slate-800 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm uppercase">
                  {currentUser.name.charAt(0) || 'U'}
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-bold text-slate-800 truncate" title={currentUser.name}>
                    {currentUser.name}
                  </span>
                  <span className="text-[10px] font-mono text-slate-500 flex items-center gap-0.5">
                    <ShieldCheck className="w-3 h-3 text-blue-500 shrink-0" />
                    {currentUser.role === Role.Admin ? 'Administrador' : 'Gestor de Cliente'}
                  </span>
                </div>
              </div>
            </div>

            <button
              onClick={handleLogout}
              className="w-full text-xs font-bold text-rose-600 hover:text-white bg-rose-50 hover:bg-rose-600 border border-rose-200/80 hover:border-rose-500 px-4 py-2 rounded-xl transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer shadow-sm shadow-rose-100/50 hover:shadow-lg hover:shadow-rose-100"
            >
              <LogOut className="w-4 h-4" />
              Cerrar Sesión Activa
            </button>
          </div>
        </aside>

        {/* ÁREA DE TRABAJO DINÁMICA DE LA APP (DENSIDAD ÓPTIMA) */}
        <section className="grow bg-transparent overflow-hidden">
          {activeTab === 'clientes' && isAdmin && (
            <ClientManager
              clients={clients}
              setClients={setClients}
              employees={employees}
              setEmployees={setEmployees}
              periods={periods}
              setPeriods={setPeriods}
              currentUserRole={currentUser.role}
              users={users}
              setUsers={setUsers}
            />
          )}

          {activeTab === 'backup' && isAdmin && (
            <BackupManager
              clients={clients}
              setClients={setClients}
              employees={employees}
              setEmployees={setEmployees}
              periods={periods}
              setPeriods={setPeriods}
              users={users}
              setUsers={setUsers}
              currentUserRole={currentUser.role}
            />
          )}

          {activeTab === 'horas' && (
            <TimecardEntry
              activePeriod={activePeriodObj}
              employees={employees.filter((e) => e.clientId === activeClientId)}
              setPeriods={setPeriods}
              currentUserRole={currentUser.role}
            />
          )}

          {activeTab === 'colaboradores' && (
            <EmployeeManager
              employees={employees}
              setEmployees={setEmployees}
              clients={allowedClients}
              currentUserRole={currentUser.role}
              activeClientId={activeClientId}
            />
          )}

          {activeTab === 'nominas' && (
            <PayrollRunner
              periods={periods.filter((p) => p.clientId === activeClientId)}
              setPeriods={setPeriods}
              activePeriod={activePeriodObj}
              setActivePeriodId={setActivePeriodId}
              employees={employees}
              setEmployees={setEmployees}
              currentUserRole={currentUser.role}
              activeClientId={activeClientId}
              clients={clients}
            />
          )}

          {activeTab === 'reportes' && (
            <ComplianceReports
              periods={periods.filter((p) => p.clientId === activeClientId)}
              setPeriods={setPeriods}
              employees={employees.filter((e) => e.clientId === activeClientId)}
              setEmployees={setEmployees}
              currentUserRole={currentUser.role}
              clients={clients}
              activeClientId={activeClientId}
            />
          )}

          {activeTab === 'leyes' && <LawConfigurator />}
        </section>

      </main>

      {/* 4. PIE DE PAGINA SUTIL */}
      <footer className="bg-white border-t border-slate-200 mt-auto py-4 px-4 md:px-6 shrink-0 text-center text-[11px] text-slate-400">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-2">
          <span>&copy; {new Date().getFullYear()} Arsius • Sistema de Nómina PR. Todos los derechos reservados.</span>
          <span className="font-mono text-[10px] text-slate-300">Construido para cumplimiento en Puerto Rico • Versión 1.2.0</span>
        </div>
      </footer>

      {/* MODAL DE CONFIRMACIÓN DE LOGOFF SUPER PULIDO */}
      {showLogoutConfirm && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full border border-slate-100/80 overflow-hidden animate-in fade-in zoom-in duration-200">
            {/* Cabecera del modal */}
            <div className="p-6 pb-4 text-center">
              <div className="w-12 h-12 bg-rose-50 border border-rose-100 rounded-full flex items-center justify-center mx-auto mb-3 text-rose-500 shadow-sm animate-bounce" style={{ animationDuration: '3s' }}>
                <LogOut className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-extrabold text-slate-900">¿Cerrar Sesión en Arsius?</h3>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                Está a punto de cerrar su sesión activa. Deberá ingresar sus credenciales nuevamente para acceder al panel de administración de nóminas.
              </p>
            </div>

            {/* Acciones */}
            <div className="bg-slate-50/80 px-4 py-3 border-t border-slate-100 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(false)}
                className="flex-1 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold py-2 px-3 border border-slate-200 rounded-lg transition cursor-pointer"
              >
                Permanecer
              </button>
              <button
                type="button"
                onClick={executeLogout}
                className="flex-1 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold py-2 px-3 rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 shadow"
              >
                <LogOut className="w-3.5 h-3.5" />
                Salir del Sistema
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
