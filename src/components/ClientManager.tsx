import React, { useState } from 'react';
import {
  Building2,
  Plus,
  Edit2,
  CheckCircle,
  XCircle,
  Mail,
  Phone,
  Tag,
  Hash,
  AlertCircle,
  Users,
  Search,
  Undo2,
  Trash2,
  Shield,
  ShieldCheck,
  KeyRound,
  ShieldAlert,
  Sparkles,
  Blocks
} from 'lucide-react';
import { ClientCompany, Role, Employee, User, PayrollPeriod } from '../types';

interface ClientManagerProps {
  clients: ClientCompany[];
  setClients: (clients: ClientCompany[]) => void;
  employees: Employee[];
  setEmployees: (employees: Employee[]) => void;
  periods?: PayrollPeriod[];
  setPeriods?: (periods: PayrollPeriod[]) => void;
  currentUserRole: Role;
  users: User[];
  setUsers: (users: User[]) => void;
}

export default function ClientManager({
  clients,
  setClients,
  employees,
  setEmployees,
  periods = [],
  setPeriods,
  currentUserRole,
  users,
  setUsers
}: ClientManagerProps) {
  const isAdmin = currentUserRole === Role.Admin;

  // Estados del formulario de Clientes
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [ein, setEin] = useState('');
  const [industry, setIndustry] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [active, setActive] = useState(true);

  // Estados de interfaz y búsqueda
  const [searchQuery, setSearchQuery] = useState('');
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Estados de navegación interna (Empresas vs Accesos)
  const [innerSubTab, setInnerSubTab] = useState<'empresas' | 'accesos'>('empresas');

  // Estados del formulario y listado de Usuarios
  const [isEditingUser, setIsEditingUser] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [userUsername, setUserUsername] = useState('');
  const [userName, setUserName] = useState('');
  const [userPassword, setUserPassword] = useState('');
  const [userRole, setUserRole] = useState<Role>(Role.Regular);
  const [userClientIds, setUserClientIds] = useState<string[]>([]);
  const [userSearchQuery, setUserSearchQuery] = useState('');

  const resetUserForm = () => {
    setIsEditingUser(false);
    setEditingUserId(null);
    setUserUsername('');
    setUserName('');
    setUserPassword('');
    setUserRole(Role.Regular);
    setUserClientIds([]);
  };

  const handleUserSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!isAdmin) {
      showMessage('Acción denegada: Solo administradores pueden configurar los accesos de usuario.', 'error');
      return;
    }

    if (!userUsername.trim() || !userName.trim()) {
      showMessage('El nombre de usuario y el nombre de la persona son obligatorios.', 'error');
      return;
    }

    const passClean = userPassword.trim() || '123';

    // Validar nombre de usuario único
    const usernameClean = userUsername.toLowerCase().trim();
    const isDuplicate = users.some(u => u.id !== editingUserId && u.username.toLowerCase() === usernameClean);
    if (isDuplicate) {
      showMessage(`El usuario "${usernameClean}" ya existe en el sistema.`, 'error');
      return;
    }

    if (userRole === Role.Regular && userClientIds.length === 0) {
      showMessage('Debe seleccionar al menos una compañía asociada para un usuario de rol Regular.', 'error');
      return;
    }

    if (editingUserId) {
      // Editar usuario existente
      const updated = users.map((u) => {
        if (u.id === editingUserId) {
          return {
            ...u,
            username: usernameClean,
            name: userName.trim(),
            role: userRole,
            password: passClean,
            clientIds: userRole === Role.Admin ? undefined : userClientIds,
          };
        }
        return u;
      });
      setUsers(updated);
      showMessage(`Usuario "${userName.trim()}" actualizado con éxito.`);
    } else {
      // Crear nuevo usuario
      const newUserId = `usr-${Date.now()}`;
      const newUser: User = {
        id: newUserId,
        username: usernameClean,
        name: userName.trim(),
        role: userRole,
        password: passClean,
        clientIds: userRole === Role.Admin ? undefined : userClientIds,
      };
      setUsers([...users, newUser]);
      showMessage(`Usuario "${userName.trim()}" registrado exitosamente. Puede ingresar con la contraseña "${passClean}".`);
    }

    resetUserForm();
  };

  const handleEditUser = (u: User) => {
    setIsEditingUser(true);
    setEditingUserId(u.id);
    setUserUsername(u.username);
    setUserName(u.name);
    setUserRole(u.role);
    setUserClientIds(u.clientIds || []);
    setUserPassword(u.password || '123');
  };

  const handleDeleteUser = (userId: string) => {
    if (!isAdmin) return;
    const target = users.find(u => u.id === userId);
    if (!target) return;
    if (target.username === 'admin' || target.username === 'regular') {
      showMessage('Acción denegada: No se pueden eliminar los usuarios por defecto del sistema.', 'error');
      return;
    }
    if (confirm(`¿Está seguro de que desea revocar el acceso del usuario "${target.name}"?`)) {
      setUsers(users.filter(u => u.id !== userId));
      showMessage(`Acceso revocado para el usuario "${target.name}".`);
    }
  };

  const handleToggleUserClient = (clientId: string) => {
    if (userClientIds.includes(clientId)) {
      setUserClientIds(userClientIds.filter(id => id !== clientId));
    } else {
      setUserClientIds([...userClientIds, clientId]);
    }
  };

  const resetForm = () => {
    setIsEditing(false);
    setEditingId(null);
    setName('');
    setEin('');
    setIndustry('');
    setPhone('');
    setEmail('');
    setActive(true);
  };

  const showMessage = (text: string, type: 'success' | 'error' = 'success') => {
    setMessage({ text, type });
    setTimeout(() => {
      setMessage(null);
    }, 4000);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!isAdmin) {
      showMessage('Acción denegada: Solo administradores pueden realizar esta operación.', 'error');
      return;
    }

    if (!name.trim() || !ein.trim()) {
      showMessage('El nombre y el Seguro Social Patronal (EIN) son obligatorios.', 'error');
      return;
    }

    // Validar formato EIN (XX-XXXXXXX) aproximado
    const cleanEin = ein.trim();
    if (!/^\d{2}-\d{7}$/.test(cleanEin) && !/^\d{9}$/.test(cleanEin)) {
      showMessage('El EIN debe tener formato XX-XXXXXXX o ser de 9 dígitos.', 'error');
      return;
    }

    // Formatear EIN convenientemente si no contiene guion
    const formattedEin = cleanEin.includes('-')
      ? cleanEin
      : `${cleanEin.slice(0, 2)}-${cleanEin.slice(2)}`;

    if (editingId) {
      // Editar cliente existente
      const updated = clients.map((c) => {
        if (c.id === editingId) {
          return {
            ...c,
            name: name.trim(),
            ein: formattedEin,
            industry: industry.trim() || 'Servicios Generales',
            phone: phone.trim() || 'N/A',
            email: email.trim() || 'N/A',
            active,
          };
        }
        return c;
      });
      setClients(updated);
      showMessage(`Compañía "${name}" actualizada con éxito.`);
    } else {
      // Crear nuevo cliente
      const newId = `cli-${Date.now()}`;
      const newCompany: ClientCompany = {
        id: newId,
        name: name.trim(),
        ein: formattedEin,
        industry: industry.trim() || 'Servicios Generales',
        phone: phone.trim() || 'N/A',
        email: email.trim() || 'N/A',
        active: true,
        createdAt: new Date().toISOString()
      };
      setClients([...clients, newCompany]);
      showMessage(`Compañía "${name}" registrada exitosamente en Arsius.`);
    }

    resetForm();
  };

  const handleEdit = (company: ClientCompany) => {
    setIsEditing(true);
    setEditingId(company.id);
    setName(company.name);
    setEin(company.ein);
    setIndustry(company.industry);
    setPhone(company.phone);
    setEmail(company.email);
    setActive(company.active);
  };

  const handleToggleStatus = (id: string) => {
    if (!isAdmin) {
      showMessage('Acción denegada: Solo administradores pueden cambiar el estatus de los clientes.', 'error');
      return;
    }
    const updated = clients.map((c) => {
      if (c.id === id) {
        const newStatus = !c.active;
        showMessage(`Compañía "${c.name}" de Arsius marcada como ${newStatus ? 'Activa' : 'Inactiva'}.`);
        return { ...c, active: newStatus };
      }
      return c;
    });
    setClients(updated);
  };

  const handleDeleteCompany = (id: string, name: string) => {
    if (!isAdmin) {
      showMessage('Acción denegada: Solo administradores pueden eliminar clientes.', 'error');
      return;
    }

    const companyEmployees = employees.filter((e) => e.clientId === id);
    const associatedEmployeesCount = companyEmployees.length;

    const companyPeriods = periods.filter((p) => p.clientId === id);
    const associatedPeriodsCount = companyPeriods.length;

    let warningText = `¿Está de acuerdo en eliminar permanentemente la empresa "${name}" del sistema Arsius?\n\n`;
    if (associatedEmployeesCount > 0) {
      warningText += `⚠️ ¡Atención! Se eliminarán permanentemente todos los datos de esta empresa, incluyendo sus ${associatedEmployeesCount} empleado(s) asociado(s).\n`;
    }
    if (associatedPeriodsCount > 0) {
      warningText += `⚠️ Se eliminarán también las ${associatedPeriodsCount} nóminas/periodos de pago de esta empresa.\n`;
    }
    warningText += `\nEsta operación NO se puede deshacer. ¿Desea continuar?`;

    if (confirm(warningText)) {
      // 1. Eliminar empleados asociados
      const remainingEmployees = employees.filter((e) => e.clientId !== id);
      setEmployees(remainingEmployees);

      // 2. Eliminar periodos asociados si existe setPeriods
      if (setPeriods && periods) {
        const remainingPeriods = periods.filter((p) => p.clientId !== id);
        setPeriods(remainingPeriods);
      }

      // 3. Eliminar la compañía
      const remainingClients = clients.filter((c) => c.id !== id);
      setClients(remainingClients);

      // 4. Limpiar los accesos de usuarios de esta compañía
      const updatedUsers = users.map((u) => {
        if (u.clientIds) {
          return {
            ...u,
            clientIds: u.clientIds.filter((cid) => cid !== id)
          };
        }
        return u;
      });
      setUsers(updatedUsers);

      showMessage(`La empresa "${name}" y todos sus datos relacionados fueron eliminados exitosamente.`);
    }
  };

  // Filtrar clientes
  const filteredClients = clients.filter((c) => {
    const q = searchQuery.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.ein.includes(q) ||
      c.industry.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Encabezado Dinámico según Subtab */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-sans font-bold text-lg text-slate-900 flex items-center gap-2">
            {innerSubTab === 'empresas' ? (
              <>
                <Building2 className="w-5 h-5 text-blue-600" />
                Gestión de Clientes Corporativos
              </>
            ) : (
              <>
                <Shield className="w-5 h-5 text-blue-600" />
                Accesos de Clientes al Portal
              </>
            )}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {innerSubTab === 'empresas'
              ? 'Administre los comercios y clientes de la firma Arsius. Estos clientes pueden reportar las horas trabajadas de sus respectivos empleados.'
              : 'Asigne credenciales y configure el acceso multiempresa para sus clientes. Un cliente puede ser autorizado para gestionar una o múltiples nóminas patronales.'}
          </p>
        </div>

        {isAdmin && (
          <>
            {innerSubTab === 'empresas' && !isEditing && (
              <button
                onClick={() => setIsEditing(true)}
                className="bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-4 py-2.5 rounded-lg flex items-center gap-1.5 transition shadow-sm cursor-pointer self-start sm:self-center"
              >
                <Plus className="w-4 h-4" />
                Nueva Empresa
              </button>
            )}
            {innerSubTab === 'accesos' && !isEditingUser && (
              <button
                onClick={() => setIsEditingUser(true)}
                className="bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-4 py-2.5 rounded-lg flex items-center gap-1.5 transition shadow-sm cursor-pointer self-start sm:self-center"
              >
                <Plus className="w-4 h-4" />
                Nuevo Usuario / Cliente
              </button>
            )}
          </>
        )}
      </div>

      {/* Segmented Controls for Sub-navigation (Admin only) */}
      {isAdmin && (
        <div className="flex border-b border-slate-200 gap-1 shrink-0">
          <button
            onClick={() => { setInnerSubTab('empresas'); resetForm(); resetUserForm(); }}
            className={`px-4 py-2.5 text-xs font-bold transition flex items-center gap-2 border-b-2 cursor-pointer ${
              innerSubTab === 'empresas'
                ? 'border-blue-600 text-blue-700 font-extrabold'
                : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-100/50 rounded-t-lg'
            }`}
          >
            <Building2 className="w-4 h-4 shrink-0 text-blue-600" />
            Empresas Clientes
          </button>
          <button
            onClick={() => { setInnerSubTab('accesos'); resetForm(); resetUserForm(); }}
            className={`px-4 py-2.5 text-xs font-bold transition flex items-center gap-2 border-b-2 cursor-pointer ${
              innerSubTab === 'accesos'
                ? 'border-blue-600 text-blue-700 font-extrabold'
                : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-100/50 rounded-t-lg'
            }`}
          >
            <Users className="w-4 h-4 shrink-0 text-amber-500" />
            Usuarios y Accesos ({users.length})
          </button>
        </div>
      )}

      {message && (
        <div
          className={`p-3.5 rounded-xl text-xs border flex items-center gap-2 ${
            message.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{message.text}</span>
        </div>
      )}

      {/* SUBVIEW 1: EMPRESAS CLIENTES */}
      {innerSubTab === 'empresas' && (
        <div className="space-y-6">
          {/* Formulario de Registro o Edición de Empresa */}
          {isEditing && isAdmin && (
            <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-semibold text-xs text-slate-700 uppercase tracking-wider flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-blue-500" />
                  {editingId ? 'Editar Cliente Corporativo' : 'Registrar Nuevo Cliente en Arsius'}
                </h3>
                <button
                  onClick={resetForm}
                  className="text-slate-400 hover:text-slate-600 transition text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" /> Cancelar
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Nombre Comercial de la Compañía *</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ej: Agro-Industrial del Caribe Inc."
                      className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500 font-medium"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Seguro Social Patronal (EIN / No. Patronal) *</label>
                    <input
                      type="text"
                      required
                      value={ein}
                      onChange={(e) => setEin(e.target.value)}
                      placeholder="Ej: 66-1234567"
                      className="w-full text-xs text-slate-800 font-mono bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500 font-medium"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Sector Industrial / Categoría</label>
                    <input
                      type="text"
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      placeholder="Ej: Retail, Logística, Restauración, Tecnología"
                      className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500 font-medium"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Teléfono de Oficina</label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Ej: 787-555-0199"
                      className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500 font-medium"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Correo Electrónico de Contacto o Nóminas</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Ej: contabilidad@compañia.com"
                      className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500 font-medium"
                    />
                  </div>

                  {editingId && (
                    <div className="md:col-span-2 flex items-center gap-2 pt-2">
                      <input
                        type="checkbox"
                        id="client-active"
                        checked={active}
                        onChange={(e) => setActive(e.target.checked)}
                        className="rounded border-slate-200 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      />
                      <label htmlFor="client-active" className="text-xs font-semibold text-slate-700 select-none cursor-pointer">
                        Compañía Activa (Habilita la asignación de tarjetas de tiempos y cálculo de nóminas)
                      </label>
                    </div>
                  )}
                </div>

                <div className="flex gap-2 justify-end pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={resetForm}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs px-4 py-2 rounded-lg cursor-pointer transition"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs px-4 py-2 rounded-lg shadow-sm cursor-pointer transition"
                  >
                    {editingId ? 'Guardar Cambios' : 'Registrar Cliente'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Filtro de búsqueda */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative grow">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por compañía, EIN/Patronal o industria..."
                className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 outline-none focus:border-blue-500 shadow-sm font-medium"
              />
            </div>
          </div>

          {/* Directorio de Empresas */}
          <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[10px] text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
                    <th className="p-4">Información del Cliente</th>
                    <th className="p-4">EIN Patronal</th>
                    <th className="p-4">Sector Industrial</th>
                    <th className="p-4 text-center">Empleados</th>
                    <th className="p-4">Contacto</th>
                    <th className="p-4">Estado</th>
                    {isAdmin && <th className="p-4 text-right">Acciones</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredClients.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-400 italic">
                        No se encontraron clientes corporativos registrados que coincidan con la búsqueda.
                      </td>
                    </tr>
                  ) : (
                    filteredClients.map((company) => {
                      const clientEmployeesCount = employees.filter((e) => e.clientId === company.id).length;

                      return (
                        <tr key={company.id} className="hover:bg-slate-50/50 transition">
                          <td className="p-4">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 font-bold font-sans">
                                {company.name.slice(0, 2).toUpperCase()}
                              </div>
                              <div>
                                <span className="font-bold text-slate-800 block text-sm">{company.name}</span>
                                <span className="text-[10px] text-slate-400">ID Arsius: {company.id}</span>
                              </div>
                            </div>
                          </td>
                          <td className="p-4 font-mono text-slate-700">{company.ein}</td>
                          <td className="p-4">
                            <span className="inline-flex items-center gap-1 bg-slate-100 text-slate-700 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase border border-slate-200/50">
                              {company.industry}
                            </span>
                          </td>
                          <td className="p-4 text-center">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-700 rounded-full font-bold text-xs border border-blue-100">
                              <Users className="w-3.5 h-3.5 shrink-0 text-blue-550" />
                              {clientEmployeesCount}
                            </span>
                          </td>
                          <td className="p-4 space-y-1 text-[11px] text-slate-600">
                            {company.email !== 'N/A' && (
                              <div className="flex items-center gap-1">
                                <Mail className="w-3 h-3 text-slate-400" />
                                <span>{company.email}</span>
                              </div>
                            )}
                            {company.phone !== 'N/A' && (
                              <div className="flex items-center gap-1">
                                <Phone className="w-3 h-3 text-slate-400" />
                                <span>{company.phone}</span>
                              </div>
                            )}
                          </td>
                          <td className="p-4">
                            <button
                              onClick={() => handleToggleStatus(company.id)}
                              disabled={!isAdmin}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider select-none border transition ${
                                company.active
                                  ? 'bg-emerald-50 border-emerald-100 text-emerald-700 hover:bg-emerald-100/70'
                                  : 'bg-rose-50 border-rose-100 text-rose-700 hover:bg-rose-100/70'
                              } ${!isAdmin ? 'cursor-not-allowed opacity-80' : 'cursor-pointer'}`}
                            >
                              {company.active ? (
                                <>
                                  <CheckCircle className="w-3 h-3 shrink-0" /> Activa
                                </>
                              ) : (
                                <>
                                  <XCircle className="w-3 h-3 shrink-0" /> Inactiva
                                </>
                              )}
                            </button>
                          </td>
                          {isAdmin && (
                            <td className="p-4 text-right space-x-1">
                              <button
                                onClick={() => handleEdit(company)}
                                className="p-1.5 hover:bg-slate-100 rounded-md text-slate-500 hover:text-blue-600 transition cursor-pointer inline-flex items-center"
                                title="Editar empresa"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteCompany(company.id, company.name)}
                                className="p-1.5 hover:bg-rose-50 rounded-md text-slate-400 hover:text-rose-600 transition cursor-pointer inline-flex items-center"
                                title="Eliminar empresa y sus empleados"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUBVIEW 2: CONTROL DE ACCESO USUARIOS DEL PORTAL */}
      {innerSubTab === 'accesos' && isAdmin && (
        <div className="space-y-6">
          {/* Formulario de Creación / Edición de Usuarios del Portal */}
          {isEditingUser && (
            <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-semibold text-xs text-slate-700 uppercase tracking-wider flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-blue-550 shrink-0" />
                  {editingUserId ? 'Modificar Acceso de Usuario' : 'Registrar Nuevo Usuario Asociado'}
                </h3>
                <button
                  onClick={resetUserForm}
                  className="text-slate-400 hover:text-slate-600 transition text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" /> Cancelar
                </button>
              </div>

              <form onSubmit={handleUserSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                  {/* Nombre Completo */}
                  <div>
                    <label className="text-xs font-bold text-slate-600 block mb-1">Nombre Completo *</label>
                    <input
                      type="text"
                      required
                      value={userName}
                      onChange={(e) => setUserName(e.target.value)}
                      placeholder="Ej: Sofía Negrón Ortiz"
                      className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500 font-medium"
                    />
                  </div>

                  {/* Nombre de Usuario */}
                  <div>
                    <label className="text-xs font-bold text-slate-600 block mb-1">Nombre de Usuario (Login) *</label>
                    <input
                      type="text"
                      required
                      value={userUsername}
                      onChange={(e) => setUserUsername(e.target.value)}
                      placeholder="Ej: sofia_negron"
                      className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500 font-mono font-medium"
                    />
                  </div>

                  {/* Contraseña de Acceso */}
                  <div>
                    <label className="text-xs font-bold text-slate-600 block mb-1">Contraseña de Acceso *</label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        value={userPassword}
                        onChange={(e) => setUserPassword(e.target.value)}
                        placeholder="Ej: 123 ó clave99"
                        className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500 font-mono font-medium"
                      />
                    </div>
                  </div>

                  {/* Rol de Sistema */}
                  <div>
                    <label className="text-xs font-bold text-slate-600 block mb-1">Rol de Acceso *</label>
                    <select
                      value={userRole}
                      onChange={(e) => setUserRole(e.target.value as Role)}
                      className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500 font-medium"
                    >
                      <option value={Role.Regular}>Regular (Acceso Limitado a Empresas)</option>
                      <option value={Role.Admin}>Admin (Acceso a Todos los Clientes)</option>
                    </select>
                  </div>

                  {/* Selección de Empresas Asociadas (Multiempresa para el cliente) */}
                  {userRole === Role.Regular && (
                    <div className="md:col-span-4 bg-slate-50 border border-slate-200/60 rounded-xl p-4 space-y-2.5">
                      <div>
                        <span className="text-xs font-extrabold text-slate-700 block">
                          Asociar Empresas Habilitadas (Multiempresa) *
                        </span>
                        <p className="text-[10px] text-slate-400">
                          Seleccione las empresas comerciales de Arsius que este cliente tendrá derecho a ver y procesar nómina.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-1">
                        {clients
                          .filter((c) => c.active)
                          .map((company) => {
                            const isChecked = userClientIds.includes(company.id);

                            return (
                              <button
                                key={company.id}
                                type="button"
                                onClick={() => handleToggleUserClient(company.id)}
                                className={`p-2.5 rounded-lg border text-left text-[11px] font-semibold transition cursor-pointer select-none flex items-center gap-2 ${
                                  isChecked
                                    ? 'bg-blue-50 border-blue-200 text-blue-800'
                                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  readOnly
                                  className="rounded border-slate-200 text-blue-600 focus:ring-blue-500 pointer-events-none"
                                />
                                <div className="truncate">
                                  <span className="font-bold block text-slate-800 truncate">{company.name}</span>
                                  <span className="text-[9px] text-slate-400 font-mono">{company.ein}</span>
                                </div>
                              </button>
                            );
                          })}

                        {clients.filter((c) => c.active).length === 0 && (
                          <div className="text-xs text-slate-400 italic p-2 md:col-span-3 text-center">
                            No hay empresas activas en el directorio corporativo para asociar. Habilítelas primero.
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex gap-2 justify-end pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={resetUserForm}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs px-4 py-2 rounded-lg cursor-pointer transition"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs px-4 py-2 rounded-lg shadow-sm cursor-pointer transition"
                  >
                    {editingUserId ? 'Guardar Permisos' : 'Añadir Acceso'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Buscador de usuarios */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative grow">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={userSearchQuery}
                onChange={(e) => setUserSearchQuery(e.target.value)}
                placeholder="Buscar por usuario persona, rol o credenciales..."
                className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 outline-none focus:border-blue-500 shadow-sm font-medium"
              />
            </div>
          </div>

          {/* Tabla de usuarios del portal */}
          <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[10px] text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
                    <th className="p-4">Identificación del Usuario</th>
                    <th className="p-4">Credencial (Login)</th>
                    <th className="p-4">Contraseña</th>
                    <th className="p-4">Rol del Sistema</th>
                    <th className="p-4">Empresas Autorizadas (Multiempresa)</th>
                    <th className="p-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users
                    .filter((u) => {
                      const q = userSearchQuery.toLowerCase();
                      return (
                        u.name.toLowerCase().includes(q) ||
                        u.username.toLowerCase().includes(q) ||
                        u.role.toLowerCase().includes(q)
                      );
                    })
                    .map((userObj) => {
                      const isDefaultSystemUser = userObj.username === 'admin' || userObj.username === 'regular';

                      return (
                        <tr key={userObj.id} className="hover:bg-slate-50/50 transition">
                          <td className="p-4">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center font-bold text-slate-700">
                                {userObj.name.slice(0, 2).toUpperCase()}
                              </div>
                              <div>
                                <span className="font-bold text-slate-800 block text-sm">{userObj.name}</span>
                                <span className="text-[10px] text-slate-400 font-mono">UID: {userObj.id}</span>
                              </div>
                            </div>
                          </td>
                          <td className="p-4">
                            <span className="bg-slate-100 text-slate-800 font-mono font-medium px-2 py-0.5 rounded text-xs select-all">
                              {userObj.username}
                            </span>
                          </td>
                          <td className="p-4">
                            <span className="bg-blue-50 text-blue-800 font-mono font-bold px-2 py-0.5 rounded text-xs select-all border border-blue-105">
                              {userObj.password || '123'}
                            </span>
                          </td>
                          <td className="p-4">
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                                userObj.role === Role.Admin
                                  ? 'bg-blue-50 border-blue-100 text-blue-700'
                                  : 'bg-amber-50 border-amber-100 text-amber-700'
                              }`}
                            >
                              {userObj.role === Role.Admin ? (
                                <>
                                  <Shield className="w-3 h-3 text-blue-500 shrink-0" /> Administrador
                                </>
                              ) : (
                                <>
                                  <Users className="w-3 h-3 text-amber-500 shrink-0" /> Cliente / Empleado
                                </>
                              )}
                            </span>
                          </td>
                          <td className="p-4">
                            {userObj.role === Role.Admin ? (
                              <span className="text-blue-600 font-bold text-[10px] flex items-center gap-1 uppercase tracking-wide">
                                <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                                Acceso Total (Todas las Empresas)
                              </span>
                            ) : (
                              <div className="flex flex-wrap gap-1 max-w-sm">
                                {userObj.clientIds && userObj.clientIds.length > 0 ? (
                                  userObj.clientIds.map((cid) => {
                                    const companyObj = clients.find((c) => c.id === cid);
                                    if (!companyObj) return null;
                                    return (
                                      <span
                                        key={cid}
                                        className="inline-flex items-center gap-1 bg-blue-50/50 hover:bg-blue-50 border border-blue-100 text-blue-800 px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase transition"
                                      >
                                        {companyObj.name}
                                      </span>
                                    );
                                  })
                                ) : (
                                  <span className="text-rose-600 font-bold bg-rose-50 border border-rose-100 px-2 py-0.5 rounded text-[10px] flex items-center gap-0.5 uppercase tracking-wide">
                                    <ShieldAlert className="w-3 h-3 shrink-0" /> Ninguna (Sin Acceso)
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="p-4 text-right space-x-1 shrink-0">
                            <button
                              onClick={() => handleEditUser(userObj)}
                              className="p-1.5 hover:bg-slate-100 rounded-md text-slate-500 hover:text-blue-600 transition cursor-pointer inline-block"
                              title="Editar usuario"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            {!isDefaultSystemUser && (
                              <button
                                onClick={() => handleDeleteUser(userObj.id)}
                                className="p-1.5 hover:bg-rose-50 rounded-md text-slate-400 hover:text-rose-600 transition cursor-pointer inline-block"
                                title="Revocar acceso"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
