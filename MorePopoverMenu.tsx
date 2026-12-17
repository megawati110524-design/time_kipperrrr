import React, { useEffect, useRef } from 'react';
import { Clock, Compass, MoreHorizontal, RotateCcw, Settings } from 'lucide-react';
import { getTranslations } from '../i18n/translations';
import type { DebateLanguage } from '../types/debate';
import type { DashboardModalKind } from './DashboardModals';

interface MorePopoverMenuProps {
  open: boolean;
  language: DebateLanguage;
  onClose: () => void;
  onReset: () => void;
  onOpenModal: (modal: DashboardModalKind) => void;
}

export const MorePopoverMenu: React.FC<MorePopoverMenuProps> = ({
  open,
  language,
  onClose,
  onReset,
  onOpenModal,
}) => {
  const t = getTranslations(language);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const items: {
    id: string;
    label: string;
    icon: React.ReactNode;
    onClick: () => void;
  }[] = [
    {
      id: 'reset',
      label: t.resetTimer,
      icon: <RotateCcw className="w-4 h-4 shrink-0" />,
      onClick: () => {
        onClose();
        onReset();
      },
    },
    {
      id: 'time',
      label: t.menuTime,
      icon: <Clock className="w-4 h-4 shrink-0" />,
      onClick: () => {
        onClose();
        onOpenModal('time');
      },
    },
    {
      id: 'navigation',
      label: t.menuNavigation,
      icon: <Compass className="w-4 h-4 shrink-0" />,
      onClick: () => {
        onClose();
        onOpenModal('navigation');
      },
    },
    {
      id: 'settings',
      label: t.menuSettings,
      icon: <Settings className="w-4 h-4 shrink-0" />,
      onClick: () => {
        onClose();
        onOpenModal('settings');
      },
    },
    {
      id: 'more',
      label: t.menuMore,
      icon: <MoreHorizontal className="w-4 h-4 shrink-0" />,
      onClick: () => {
        onClose();
        onOpenModal('more');
      },
    },
  ];

  return (
    <>
      <div
        className="fixed inset-0 z-30"
        aria-hidden="true"
        onClick={onClose}
      />
      <div
        ref={menuRef}
        role="menu"
        data-testid="more-popover-menu"
        className="fixed right-2.5 bottom-16 z-40 w-52 max-w-[calc(100vw-20px)] rounded-2xl border border-zinc-200 dark:border-white/15 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-xl shadow-2xl p-1.5 space-y-1 text-zinc-950 dark:text-zinc-50"
      >
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            role="menuitem"
            data-testid={`more-popover-item-${item.id}`}
            onClick={item.onClick}
            className="w-full min-h-[40px] px-3 rounded-xl flex items-center gap-2.5 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-white/10 transition cursor-pointer text-left"
          >
            {item.icon}
            <span className="truncate">{item.label}</span>
          </button>
        ))}
      </div>
    </>
  );
};
