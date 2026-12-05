'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ActiveEmoteEvent, ChatMessage, EMOTE_LIST } from '@gamehouse/shared';
import { useGameStore } from '../../../stores/useGameStore';
import { useEmoteStore } from '../../../stores/useEmoteStore';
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

export function usePlayerEmoteBubbles() {
  const activeEmotes = useEmoteStore((s) => s.activeEmotes);
  const removeEmote = useEmoteStore((s) => s.removeEmote);

  const emoteByPlayer = useMemo(() => {
    const map: Record<string, ActiveEmoteEvent | undefined> = {};
    for (const ev of activeEmotes) {
      map[ev.playerId] = ev;
    }
    return map;
  }, [activeEmotes]);

  return { emoteByPlayer, dismissEmote: removeEmote };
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
              <span className="text-[9.5px] font-black truncate" style={{ color: accentColor }}>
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

interface CharacterEmoteBubbleOverlayProps {
  emote: ActiveEmoteEvent | null | undefined;
  accentColor?: string;
  placement?: 'top' | 'bottom';
  hasActiveChat?: boolean;
  onDismiss?: () => void;
  className?: string;
}

export const CharacterEmoteBubbleOverlay: React.FC<CharacterEmoteBubbleOverlayProps> = ({
  emote,
  accentColor = '#FBBF24',
  placement = 'top',
  hasActiveChat = false,
  onDismiss,
  className = '',
}) => {
  const emoteMeta = emote ? EMOTE_LIST.find((e) => e.id === emote.emoteId) || EMOTE_LIST[0] : null;
  const verticalShift = hasActiveChat ? (placement === 'top' ? '-translate-y-[165%]' : 'translate-y-[165%]') : placement === 'top' ? '-translate-y-full' : 'translate-y-full';

  return (
    <AnimatePresence>
      {emote && emoteMeta && (
        <motion.div
          key={emote.id}
          initial={{ scale: 0.35, opacity: 0, y: placement === 'top' ? 10 : -10 }}
          animate={{ scale: [0.65, 1.08, 1], opacity: 1, y: 0 }}
          exit={{ scale: 0.35, opacity: 0, y: placement === 'top' ? -8 : 8 }}
          transition={{ type: 'spring', stiffness: 460, damping: 22 }}
          onClick={(e) => {
            e.stopPropagation();
            onDismiss?.();
          }}
          className={`pointer-events-auto cursor-pointer select-none z-50 ${
            placement === 'top' ? 'absolute -top-2 left-1/2 -translate-x-1/2' : 'absolute -bottom-2 left-1/2 -translate-x-1/2'
          } ${verticalShift} ${className}`}
          title={emoteMeta.label}
        >
          <div
            className="relative px-2.5 py-2 rounded-2xl bg-[#101A35]/95 border-2 backdrop-blur-md flex flex-col items-center gap-0.5 min-w-[76px]"
            style={{
              borderColor: accentColor,
              boxShadow: `0 10px 28px ${accentColor}55`,
            }}
          >
            <motion.img
              src={emoteMeta.image}
              alt={emoteMeta.label}
              animate={{ rotate: [0, -7, 7, -3, 0], scale: [0.92, 1.08, 1] }}
              transition={{ duration: 0.7, ease: 'easeOut' }}
              className="w-11 h-11 sm:w-12 sm:h-12 object-contain drop-shadow-md"
            />
            <span className="px-1.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-[9px] font-black text-amber-300 whitespace-nowrap leading-none">
              {emoteMeta.label}
            </span>

            {!hasActiveChat && (
              <span
                className={`absolute left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-[#101A35] ${
                  placement === 'top'
                    ? '-bottom-[6px] border-r-2 border-b-2'
                    : '-top-[6px] border-l-2 border-t-2'
                }`}
                style={{ borderColor: accentColor }}
              />
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
