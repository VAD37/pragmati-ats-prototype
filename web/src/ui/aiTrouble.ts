import { useCallback, useEffect, useState } from 'react';
import { call } from '../api/calls';
import { usePoll } from './kit';

/**
 * While a run is going: is the AI part not answering at all (`down`, from the light route `GET /api/ai/state`, whose
 * probe the server keeps for 5 seconds), or are some of this run's calls failing and being tried again (`retry`, the same
 * route's count of this run's failed AI calls)?
 * Anything the server refuses to tell leaves it null, and the run page just says it is running.
 */
export type AiTrouble = 'down' | 'retry' | null;
export function useAiTrouble(active: boolean, runId: string): AiTrouble {
  const [state, setState] = useState<AiTrouble>(null);
  const check = useCallback(() => {
    call<{ up?: boolean; failed?: number }>('GET', `/api/ai/state?run_id=${encodeURIComponent(runId)}`).then(
      (st) => setState(st?.up === false ? 'down' : (st?.failed ?? 0) > 0 ? 'retry' : null),
      () => setState(null),
    );
  }, [runId]);
  useEffect(() => {
    if (active) check();
    else setState(null);
  }, [active, check]);
  usePoll(active, 5000, check);
  return state;
}
