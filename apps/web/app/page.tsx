import React from 'react';
import dynamic from 'next/dynamic';

const HomeContent = dynamic(
  () => import('../features/home/HomeContent').then((mod) => mod.HomeContent),
  {
    ssr: false,
    loading: () => (
      <div className="min-h-screen bg-[#EAF3FF] text-[#26324A] flex flex-col items-center justify-center p-4 relative overflow-hidden">
        <div className="absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#287BFA]/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-72 h-72 rounded-full bg-[#FF8A26]/15 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col items-center text-center bg-white border-2 border-[#C7D8F4] rounded-3xl px-8 py-7 shadow-[0_18px_40px_-12px_rgba(38,50,74,0.16),0_6px_0_0_#D5E3FA]">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#287BFA] via-[#A855F7] to-[#FF8A26] p-[2.5px] shadow-[0_4px_0_0_#1D5CC2] animate-bounce mb-4">
            <div className="w-full h-full rounded-[13px] bg-white flex items-center justify-center p-2">
              <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
                <path d="M50 10 L89 41 L80 48 L50 23 L20 48 L11 41 Z" fill="#FF8A26" />
                <path
                  d="M22 46 C22 42 26 38 30 38 L70 38 C74 38 78 42 78 46 L82 72 C83 80 75 86 68 82 L58 76 L42 76 L32 82 C25 86 17 80 18 72 Z"
                  fill="#287BFA"
                />
                <rect x="30" y="52" width="6" height="14" rx="2" fill="#FFFFFF" />
                <rect x="26" y="56" width="14" height="6" rx="2" fill="#FFFFFF" />
                <circle cx="64" cy="54" r="3.4" fill="#FF8A26" />
                <circle cx="72" cy="62" r="3.4" fill="#20B981" />
                <circle cx="64" cy="70" r="3.4" fill="#FF6B9A" />
                <circle cx="56" cy="62" r="3.4" fill="#FACC15" />
              </svg>
            </div>
          </div>

          <p className="font-display text-xl font-bold text-[#26324A] tracking-tight">
            GAME<span className="text-[#287BFA]">HOUSE</span>
          </p>
          <p className="text-xs font-extrabold text-[#566582] mt-1">
            Menyiapkan Arena Nusantara...
          </p>

          <div className="flex items-center gap-1.5 mt-4" aria-hidden="true">
            <span className="w-2.5 h-2.5 rounded-full bg-[#287BFA] animate-bounce" />
            <span
              className="w-2.5 h-2.5 rounded-full bg-[#A855F7] animate-bounce"
              style={{ animationDelay: '0.12s' }}
            />
            <span
              className="w-2.5 h-2.5 rounded-full bg-[#FF8A26] animate-bounce"
              style={{ animationDelay: '0.24s' }}
            />
          </div>
        </div>
      </div>
    ),
  }
);

export default function HomePage() {
  return <HomeContent />;
}
