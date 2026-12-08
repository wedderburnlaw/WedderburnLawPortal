import { useEffect, useRef } from 'react';

export function useScannerGun(onScan: (barcode: string) => void) {
  const bufferRef = useRef('');
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore key events if the user is typing in a textarea or standard input (unless it's specifically for a scanner)
      const target = e.target as HTMLElement;
      const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA';
      
      // We still want to allow scanning if they happen to be focused on the search bar
      // But if they are typing a name or price, we shouldn't steal those keystrokes unless it's extremely fast.
      
      if (e.key === 'Enter') {
        if (bufferRef.current.length > 3) {
          onScan(bufferRef.current);
          if (isInput && (target as HTMLInputElement).type === 'text') {
            // Prevent the enter from submitting a form if it came from a scanner
            e.preventDefault();
          }
        }
        bufferRef.current = '';
        return;
      }

      // Only accept printable characters
      if (e.key.length === 1) {
        bufferRef.current += e.key;

        // Clear buffer if typing is too slow (human typing vs scanner)
        // A scanner types incredibly fast (usually < 20ms per character)
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        timeoutRef.current = setTimeout(() => {
          bufferRef.current = '';
        }, 50); // 50ms threshold
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [onScan]);
}
