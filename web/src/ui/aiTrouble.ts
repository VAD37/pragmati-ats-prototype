import { useCallback, useEffect, useState } from 'react';
import { call } from '../api/calls';
import { usePoll } from './kit';

/**
 * While a run is going: is the AI part not answering at all (`down`, from the light route `GET /api/ai/state`, whose
 * probe the server keeps for 5 seconds), or are some of this run's calls failing and being tried again (`retry`, the same
 * route's count of this run's failed AI calls)?
 * Anything the server refuses to tell leaves it null, and the run page just says it is running.
 */
export type AiTrouble = 'down' | 'retry' | 'off' | 'fault_timeout' | 'fault_invalid' | 'fault_low_conf' | 'budget_off' | 'budget_blocked' | null;
/** The run-page line for each state; the four forced states are the client's AI switch (`mode` of the same route). */
const KEYS = { down: 'run.aiDown', retry: 'run.aiRetry', off: 'run.aiOff', fault_timeout: 'run.aiFaultTimeout', fault_invalid: 'run.aiFaultInvalid', fault_low_conf: 'run.aiFaultLow', budget_off: 'run.aiBudgetOff', budget_blocked: 'scr.aiStopped' } as const;
export const troubleKey = (t: Exclude<AiTrouble, null>) => KEYS[t];
const RULES = ['off', 'fault_timeout', 'fault_invalid', 'fault_low_conf', 'budget_off'] as const;
const ruleMode = (m?: string) => RULES.find((r) => r === m);
export const onRules = (t: AiTrouble) => t === 'off' || t === 'fault_timeout' || t === 'fault_invalid' || t === 'fault_low_conf' || t === 'budget_off';
export function useAiStatus(active: boolean, runId: string) {
  const [state, setState] = useState<{ trouble: AiTrouble; available: boolean }>({ trouble: null, available: false });
  const check = useCallback(() => {
    call<{ up?: boolean; failed?: number; mode?: string }>('GET', `/api/ai/state?run_id=${encodeURIComponent(runId)}`).then(
      (st) => setState({
        trouble: st?.mode === 'budget_blocked' ? 'budget_blocked' : ruleMode(st?.mode) ?? (st?.up === false ? 'down' : (st?.failed ?? 0) > 0 ? 'retry' : null),
        available: st?.up === true && st.mode === 'ok',
      }),
      () => setState({ trouble: null, available: false }),
    );
  }, [runId]);
  useEffect(() => {
    if (active) check();
    else setState({ trouble: null, available: false });
  }, [active, check]);
  usePoll(active, 5000, check);
  return state;
}

export function useAiTrouble(active: boolean, runId: string): AiTrouble {
  return useAiStatus(active, runId).trouble;
}
