import React from 'react';
// @ts-ignore
import arsiusLogoJpg from '../assets/images/ArsiusLogo.jpg';

interface ArsiusLogoProps {
  variant?: 'horizontal' | 'vertical' | 'icon';
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'custom';
  className?: string;
  iconClassName?: string;
  theme?: 'light' | 'dark';
}

export default function ArsiusLogo({
  variant = 'horizontal',
  size = 'md',
  className = '',
  iconClassName = '',
  theme = 'light',
}: ArsiusLogoProps) {
  // Ajuste fino del tamaño según el uso en la app
  const sizeClasses = {
    sm: 'h-8 md:h-10',
    md: 'h-12 md:h-16',
    lg: 'h-20 md:h-24',
    xl: 'h-28 md:h-36',
    custom: '',
  };

  const currentSizeClass = sizeClasses[size];

  // El usuario desea usar exclusivamente la imagen proporcionada sin alteración.
  // El fondo del JPEG original es blanco puro, por lo que creamos un sutil contenedor 
  // agradable que aísla o integra la imagen con el lienzo circundante.
  return (
    <div 
      className={`inline-flex items-center justify-center bg-white rounded-lg p-1.5 shadow-sm border border-slate-200/50 transition-all duration-300 hover:shadow ${currentSizeClass} ${className}`}
      style={{ aspectRatio: 'auto' }}
    >
      <img
        src={arsiusLogoJpg}
        alt="ARSIUS"
        className={`h-full max-h-full w-auto object-contain pointer-events-none select-none rounded-[3px] ${iconClassName}`}
        referrerPolicy="no-referrer"
      />
    </div>
  );
}
