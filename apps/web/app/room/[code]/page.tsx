import React from 'react';
import dynamic from 'next/dynamic';

const RoomContainer = dynamic(
  () => import('../../../features/room/RoomContainer').then((mod) => mod.RoomContainer),
  {
    ssr: false,
    loading: () => (
      <div className="min-h-screen bg-[#EAF3FF] text-[#26324A] flex flex-col items-center justify-center p-4">
        <div className="w-16 h-16 rounded-3xl bg-white border-2 border-[#C7D8F4] shadow-[0_6px_0_0_#D5E3FA] flex items-center justify-center animate-bounce mb-4">
          <span className="text-3xl">🎮</span>
        </div>
        <p className="font-display text-lg font-bold text-[#26324A]">
          Memasuki Room GameHouse...
        </p>
        <p className="text-xs font-bold text-[#566582] mt-1">
          Menyiapkan arena bermain
        </p>
      </div>
    ),
  }
);

export function generateStaticParams() {
  return [];
}

export default function RoomPage({ params }: { params: { code: string } }) {
  const roomCode = params?.code || '';
  return <RoomContainer roomCode={roomCode.toUpperCase()} />;
}
