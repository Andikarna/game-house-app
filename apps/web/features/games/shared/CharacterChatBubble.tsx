'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChatMessage } from '@gamehouse/shared';
import { useGameStore } from '../../../stores/useGameStore';
import { ClimberAvatarIcon } from '../../../components/ui/AvatarSelector';

export function usePlayerChatBubbles(durationMs = 4500) {
  const chatMessages = useGameStore((s) => s.chatMessages);
  const [activeChats, setActiveChats] = useState<Record<string, ChatMessage | null>>({});
  const timeoutsRef = useRef<Record<string, NodeJS.Timeout>>({});
  const lastSeenIdRef = useRef<string>('');

  const dismissChat = (playerId: string) => {
    if (timeoutsRef.current[playerId]) {
      clearTimeout(timeoutsRef.current[playerId]);
      delete timeoutsRef.current[playerId];
    }
    setActiveChats((prev) => ({ ...prev, [playerId]: null }));
  };

  useEffect(() => {
    if (!chatMessages || chatMessages.length === 0) return;
    const latest = chatMessages[chatMessages.length - 1];
    if (!latest || latest.id === lastSeenIdRef.current) return;
    lastSeenIdRef.current = latest.id;

    // Ignore stale messages restored long after sending
    if (Date.now() - latest.timestamp > 5500) return;

    const pId = latest.playerId;
    if (!pId) return;

    if (timeoutsRef.current[pId]) {
      clearTimeout(timeoutsRef.current[pId]);
    }

    setActiveChats((prev) => ({ ...prev, [pId]: latest }));
    timeoutsRef.current[pId] = setTimeout(() => {
      setActiveChats((prev) => (prev[pId]?.id === latest.id ? { ...prev, [pId]: null } : prev));
      delete timeoutsRef.current[pId];
    }, durationMs);
  }, [chatMessages, durationMs]);

  useEffect(() => {
    return () => {
      Object.values(timeoutsRef.current).forEach((t) => clearTimeout(t));
    };
  }, []);

  return { activeChats, dismissChat };
}

interface CharacterChatBubbleOverlayProps {
  chat: ChatMessage | null | undefined;
  accentColor?: string;
  placement?: 'top' | 'bottom';
  onDismiss?: () => void;
  className?: string;
}

export const CharacterChatBubbleOverlay: React.FC<CharacterChatBubbleOverlayProps> = ({
  chat,
  accentColor = '#38BDF8',
  placement = 'top',
  onDismiss,
  className = '',
}) => {
  return (
    <AnimatePresence>
      {chat && (
        <motion.div
          key={chat.id}
          initial={{ scale: 0.35, opacity: 0, y: placement === 'top' ? 12 : -12 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.25, opacity: 0, y: placement === 'top' ? -8 : 8 }}
          transition={{ type: 'spring', stiffness: 480, damping: 24 }}
          onClick={(e) => {
            e.stopPropagation();
            onDismiss?.();
          }}
          className={`pointer-events-auto cursor-pointer select-none z-50 ${
            placement === 'top'
              ? 'absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full'
              : 'absolute -bottom-2 left-1/2 -translate-x-1/2 translate-y-full'
          } ${className}`}
          title="Klik untuk menutup balon chat"
        >
          <div
            className="relative px-2.5 py-1.5 rounded-2xl bg-[#101A35]/95 border-2 shadow-[0_12px_28px_rgba(0,0,0,0.65)] backdrop-blur-md min-w-[100px] max-w-[165px] sm:max-w-[195px]"
            style={{
              borderColor: accentColor,
              boxShadow: `0 10px 26px ${accentColor}45`,
            }}
          >
            <div className="flex items-center gap-1.5 mb-0.5">
              <ClimberAvatarIcon avatar={chat.avatar} size={16} shape="circle" />
              <span
                className="text-[9.5px] font-black truncate"
                style={{ color: accentColor }}
              >
                {chat.nickname}
              </span>
            </div>
            <p className="text-[10.5px] sm:text-[11px] font-bold text-[#F8FAFC] leading-snug break-words">
              {chat.message}
            </p>

            {/* Speech Bubble Tail */}
            <span
              className={`absolute left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-[#101A35] ${
                placement === 'top'
                  ? '-bottom-[6px] border-r-2 border-b-2'
                  : '-top-[6px] border-l-2 border-t-2'
              }`}
              style={{ borderColor: accentColor }}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
