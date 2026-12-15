'use client';

import { forwardRef, type TextareaHTMLAttributes, type SyntheticEvent } from 'react';

type Props = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange' | 'onKeyDown' | 'value'> & {
  value: string;
  onEdit: (text: string) => void;
  onBlocked: () => void;
};

// The browser never edits the scored text. Only single keyboard actions can
// update React state, even if a clipboard or text expander skips the paste event.
const ManualTypingField = forwardRef<HTMLTextAreaElement, Props>(function ManualTypingField(
  { value, onEdit, onBlocked, ...props }, ref
) {
  const block = (event: SyntheticEvent) => {
    event.preventDefault();
    onBlocked();
  };
  return (
    <textarea
      {...props}
      ref={ref}
      value={value}
      autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
      onKeyDown={event => {
        const { key, nativeEvent } = event;
        if (key === 'Tab' || key === 'Escape') return;
        if (!nativeEvent.isTrusted || nativeEvent.isComposing || document.hidden ||
            document.activeElement !== event.currentTarget) return block(event);
        if (event.metaKey || (event.ctrlKey && !event.getModifierState('AltGraph'))) {
          if (['v', 'x', 'c', 'z', 'y'].includes(key.toLowerCase())) block(event);
          return;
        }
        if (key === 'Insert' && event.shiftKey) return block(event);
        if (key === 'Backspace') {
          event.preventDefault();
          if (value.length) onEdit(value.slice(0, -1));
          return;
        }
        if (key.length !== 1 && key !== 'Enter') return;
        event.preventDefault();
        if (!event.repeat) onEdit(value + (key === 'Enter' ? '\n' : key));
      }}
      onCopy={block} onPaste={block} onDrop={block} onCut={block}
      onDragOver={event => event.preventDefault()}
      onBeforeInput={block} onCompositionStart={block}
      onChange={event => {
        // Also restore non-cancelable replacements (autocorrect, dictation, IME).
        event.currentTarget.value = value;
        block(event);
      }}
      onSelect={event => {
        const field = event.currentTarget;
        if (field.selectionStart !== value.length || field.selectionEnd !== value.length) {
          field.setSelectionRange(value.length, value.length);
        }
      }}
    />
  );
});

export default ManualTypingField;
