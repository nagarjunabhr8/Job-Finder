'use client';

import { useEffect, useRef } from 'react';
import { Loader2 } from 'lucide-react';

interface Props {
  messages: string[];
  isLoading: boolean;
}

export function StatusLog({ messages, isLoading }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return (
    <div className="bg-gray-900 rounded-2xl overflow-hidden border border-gray-800">
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-gray-800 bg-gray-950">
        <div className="flex gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
          <span className="w-2.5 h-2.5 rounded-full bg-yellow-500" />
          <span className="w-2.5 h-2.5 rounded-full bg-green-500" />
        </div>
        <span className="text-xs text-gray-400 ml-1 font-mono">Agent Log</span>
        {isLoading && <Loader2 size={12} className="animate-spin text-blue-400 ml-auto" />}
      </div>

      <div className="h-48 overflow-y-auto p-4 font-mono text-xs space-y-1.5">
        {messages.map((msg, i) => (
          <div key={i} className="flex gap-2">
            <span className="text-gray-600 select-none">{String(i + 1).padStart(2, '0')}</span>
            <span className={
              msg.includes('✓') || msg.includes('sent') ? 'text-green-400' :
              msg.includes('Error') || msg.includes('error') ? 'text-red-400' :
              msg.startsWith('Searching') ? 'text-blue-400' :
              msg.startsWith('Fetching') ? 'text-yellow-400' :
              'text-gray-300'
            }>
              {msg}
            </span>
          </div>
        ))}
        {isLoading && (
          <div className="flex gap-2">
            <span className="text-gray-600 select-none">&nbsp;&nbsp;</span>
            <span className="text-gray-500 animate-pulse">▌</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
