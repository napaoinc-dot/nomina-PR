import React, { useState } from 'react';
import { Key, Eye, EyeOff } from 'lucide-react';
import { User, Role } from '../types';
import { SEED_USERS } from '../mockData';
import ArsiusLogo from './ArsiusLogo';

interface LoginScreenProps {
  onLoginSuccess: (user: User) => void;
}

export default function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const [username, setUsername] = useState('usuario');
  const [password, setPassword] = useState('demo'); // seed password
  const [showPassword, setShowPassword] = useState(false);
  const [errorStatus, setErrorStatus] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorStatus(null);

    // Búsqueda de usuario dinámica
    const storedUsersStr = localStorage.getItem('pr_payroll_users');
    let systemUsers = SEED_USERS;
    if (storedUsersStr) {
      try {
        systemUsers = JSON.parse(storedUsersStr);
      } catch (err) {}
    }

    const foundUser = systemUsers.find(
      (u) => u.username.toLowerCase() === username.toLowerCase().trim()
    );

    const expectedPassword = foundUser?.password || '123';

    if (foundUser && password === expectedPassword) {
      const loggedUser = {
        ...foundUser,
        lastLogin: new Date().toISOString(),
      };
      onLoginSuccess(loggedUser);
    } else {
      setErrorStatus('Credenciales incorrectas. Verifique el usuario y la contraseña ingresada.');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 md:px-6">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        
        {/* Cabecera decorativa pero institucional */}
        <div className="bg-slate-900 px-6 py-8 text-center text-white relative">
          <div className="flex justify-center">
            <ArsiusLogo variant="vertical" theme="dark" size="xl" />
          </div>
        </div>

        {/* Formulario */}
        <form onSubmit={handleSubmit} className="p-6 md:p-8 space-y-5">
          {errorStatus && (
            <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-lg p-3">
              {errorStatus}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 uppercase tracking-wider block">
              Usuario del Sistema
            </label>
            <div className="relative">
              <input
                id="username"
                name="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="w-full text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition"
                placeholder="usuario"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 uppercase tracking-wider block">
              Contraseña
            </label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-lg pl-3.5 pr-10 py-2.5 outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition"
                placeholder="Escriba su contraseña"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="pt-2">
            <button
              id="login-btn"
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm rounded-lg py-2.5 transition shadow-sm hover:shadow active:scale-[0.98] inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Key className="w-4 h-4" />
              Ingresar al Sistema
            </button>
          </div>

          <div className="border-t border-slate-100 pt-4 text-center">
            <p className="text-[11px] text-slate-400 font-mono">
              Demo logins: demo | Clave: demo
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}
