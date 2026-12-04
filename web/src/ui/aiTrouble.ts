import { useCallback, useEffect, useState } from 'react';
import { admin } from '../api/admin';
import { aiCalls } from '../api/aicalls';
import { usePoll } from './kit';

/**
 * While a run is going: is the AI part not answering at all (`down`, from the AI part's own up flag on Operations),
 * or are some of this run's calls failing and being tried again (`retry`, from the run's failed AI calls)?
 * Anything the server refuses to tell leaves it null, and the run page just says it is running.
 */
export type AiTrouble = 'down' | 'retry' | null;
export function useAiTrouble(active: boolean, runId: string): AiTrouble {
  const [state, setState] = useState<AiTrouble>(null);
  const check = useCallback(() => {
    Promise.all([admin.ops().catch(() => null), aiCalls.list({ run_id: runId, limit: 1 }).catch(() => null)]).then(([ops, calls]) => {
      const part = ops?.services?.find((s) => s.part === 'ai');
      if (part && !part.up) setState('down');
      else setState((calls?.totals?.failed ?? 0) > 0 ? 'retry' : null);
    });
  }, [runId]);
  useEffect(() => {
    if (active) check();
    else setState(null);
  }, [active, check]);
  usePoll(active, 5000, check);
  return state;
}
