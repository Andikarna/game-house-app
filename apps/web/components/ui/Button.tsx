'use client';

import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'accent' | 'orange' | 'danger' | 'ghost' | 'success' | 'purple' | 'pink';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  tone?: 'dark' | 'playful';
  isLoading?: boolean;
  glow?: boolean;
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  tone = 'dark',
  isLoading = false,
  glow = false,
  icon,
  className = '',
  disabled,
  ...props
}) => {
  const baseStyles =
    tone === 'playful'
      ? 'inline-flex items-center justify-center font-extrabold tracking-wide rounded-2xl transition-all duration-150 disabled:opacity-50 disabled:pointer-events-none select-none cursor-pointer'
      : 'inline-flex items-center justify-center font-bold tracking-wide rounded-xl transition-all duration-200 active:scale-95 disabled:opacity-50 disabled:pointer-events-none select-none cursor-pointer';

  const sizeStyles = {
    sm: 'px-3 py-1.5 text-xs gap-1.5',
    md: 'px-5 py-2.5 text-sm gap-2',
    lg: 'px-6 py-3 text-base gap-2.5',
    xl: 'px-8 py-4 text-lg gap-3 rounded-2xl',
  };

  const darkVariantStyles: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white hover:from-indigo-400 hover:to-purple-500 border border-indigo-400/30',
    secondary: 'bg-surface-elevated text-slate-200 hover:bg-surface-card border border-slate-700/60 hover:border-slate-500',
    accent: 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white hover:from-cyan-400 hover:to-blue-500 border border-cyan-400/30',
    orange: 'bg-gradient-to-r from-orange-500 to-amber-500 text-white hover:from-orange-400 hover:to-amber-400 border border-orange-400/40',
    danger: 'bg-gradient-to-r from-red-600 to-rose-700 text-white hover:from-red-500 hover:to-rose-600 border border-red-500/30',
    ghost: 'bg-transparent text-slate-400 hover:text-white hover:bg-surface-elevated',
    success: 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white hover:from-emerald-400 hover:to-teal-500 border border-emerald-400/30',
    purple: 'bg-gradient-to-r from-purple-500 to-fuchsia-600 text-white hover:from-purple-400 hover:to-fuchsia-500 border border-purple-400/30',
    pink: 'bg-gradient-to-r from-pink-500 to-rose-500 text-white hover:from-pink-400 hover:to-rose-400 border border-pink-400/30',
  };

  const playfulVariantStyles: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary:
      'bg-[#287BFA] hover:bg-[#1E70F0] text-white border-2 border-[#1B64D8] shadow-[0_4px_0_0_#1554BD,0_10px_20px_-6px_rgba(40,123,250,0.40)] active:shadow-[0_1px_0_0_#1554BD] active:translate-y-[3px]',
    secondary:
      'bg-white hover:bg-[#F4F8FF] text-[#26324A] border-2 border-[#C7D8F4] hover:border-[#287BFA] shadow-[0_4px_0_0_#C7D8F4,0_8px_18px_-6px_rgba(38,50,74,0.12)] active:shadow-[0_1px_0_0_#C7D8F4] active:translate-y-[3px]',
    accent:
      'bg-[#FF8A26] hover:bg-[#F57C14] text-white border-2 border-[#E06D0A] shadow-[0_4px_0_0_#C65B00,0_10px_20px_-6px_rgba(255,138,38,0.42)] active:shadow-[0_1px_0_0_#C65B00] active:translate-y-[3px]',
    orange:
      'bg-[#FF8A26] hover:bg-[#F57C14] text-white border-2 border-[#E06D0A] shadow-[0_4px_0_0_#C65B00,0_10px_20px_-6px_rgba(255,138,38,0.42)] active:shadow-[0_1px_0_0_#C65B00] active:translate-y-[3px]',
    success:
      'bg-[#20B981] hover:bg-[#19A773] text-white border-2 border-[#129364] shadow-[0_4px_0_0_#0D7750,0_10px_20px_-6px_rgba(32,185,129,0.40)] active:shadow-[0_1px_0_0_#0D7750] active:translate-y-[3px]',
    purple:
      'bg-[#A855F7] hover:bg-[#9740EB] text-white border-2 border-[#8832DC] shadow-[0_4px_0_0_#6F20BD,0_10px_20px_-6px_rgba(168,85,247,0.38)] active:shadow-[0_1px_0_0_#6F20BD] active:translate-y-[3px]',
    pink:
      'bg-[#FF6B9A] hover:bg-[#F55487] text-white border-2 border-[#DF3C70] shadow-[0_4px_0_0_#BD2657,0_10px_20px_-6px_rgba(255,107,154,0.40)] active:shadow-[0_1px_0_0_#BD2657] active:translate-y-[3px]',
    danger:
      'bg-rose-500 hover:bg-rose-600 text-white border-2 border-rose-600 shadow-[0_4px_0_0_#BE123C] active:shadow-[0_1px_0_0_#BE123C] active:translate-y-[3px]',
    ghost:
      'bg-transparent hover:bg-[#EAF3FF] text-[#566582] hover:text-[#26324A] border-2 border-transparent active:scale-95',
  };

  const glowStyles =
    glow && tone === 'dark'
      ? {
          primary: 'shadow-glow-primary',
          secondary: 'shadow-lg shadow-black/40',
          accent: 'shadow-glow-cyan',
          orange: 'shadow-glow-orange',
          danger: 'shadow-lg shadow-red-500/30',
          ghost: '',
          success: 'shadow-lg shadow-emerald-500/30',
          purple: 'shadow-glow-accent',
          pink: 'shadow-lg shadow-pink-500/30',
        }[variant]
      : '';

  const chosenVariant = tone === 'playful' ? playfulVariantStyles[variant] : darkVariantStyles[variant];

  return (
    <button
      className={`${baseStyles} ${sizeStyles[size]} ${chosenVariant} ${glowStyles} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <span className="w-4 h-4 border-2 border-current/30 border-t-current rounded-full animate-spin" />
      ) : (
        icon && <span className="shrink-0">{icon}</span>
      )}
      <span>{children}</span>
    </button>
  );
};
