'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Maximize } from 'lucide-react';

// The native modal makes the rest of the document inert for mouse, keyboard
// and assistive technology. Escape remains a way to leave the attempt.
export default function ArenaScreen({ children, onLeave }: {
  children: ReactNode;
  onLeave: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const screen = dialog.current!;
    screen.showModal();
    return () => screen.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label="Fullscreen typing test"
      className="arena-screen"
      onCancel={onLeave}
      onContextMenu={event => event.preventDefault()}
      onKeyDownCapture={event => {
        if (event.key === 'Escape') {
          onLeave();
        } else if (event.key === 'Tab') {
          // The only two controls are the typing field and the exit button.
          event.preventDefault();
          const selector = event.target instanceof HTMLTextAreaElement ? 'button' : 'textarea';
          dialog.current?.querySelector<HTMLElement>(selector)?.focus();
        } else if ((event.ctrlKey || event.metaKey) && !event.getModifierState('AltGraph') &&
            ['f', 'g', 'p', 's', 'u', 'a'].includes(event.key.toLowerCase())) {
          event.preventDefault();
        }
      }}
    >
      <div className="max-w-4xl mx-auto w-full my-auto">
        <div className="flex items-center justify-between mb-5 gap-4 text-sm">
          <span className="flex items-center gap-2 text-indigo-700 font-semibold">
            <Maximize size={16} aria-hidden /> Fullscreen test
          </span>
          <button type="button" onClick={onLeave}
            className="text-sm text-red-700 font-semibold rounded-lg px-3 py-2 hover:bg-red-50 focus-visible:outline-red-600">
            End attempt without scoring
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
