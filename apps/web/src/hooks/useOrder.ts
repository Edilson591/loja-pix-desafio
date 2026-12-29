import { useEffect, useRef, useState } from 'react';
import { api, ApiError, type Order } from '../api';

export function useOrder(id: string, initialBusy: boolean, initialError: boolean, clearInitialError: () => void) {
  const [order, setOrder] = useState<Order | null>(null);
  const [loadError, setLoadError] = useState<'missing' | 'error' | null>(null);
  const [loading, setLoading] = useState(true);
  const [networkError, setNetworkError] = useState(false);
  const [paused, setPaused] = useState(false);
  const [cycle, setCycle] = useState(0);
  const [action, setAction] = useState(false);
  const [actionError, setActionError] = useState('');
  const [attemptFailed, setAttemptFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const actionLock = useRef(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true); setLoadError(null);
    api.order(id).then(data => { if (active) setOrder(data); }).catch(error => { if (active) setLoadError(error instanceof ApiError && error.status === 404 ? 'missing' : 'error'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, reload]);

  const attempt = order?.current_attempt;
  const canPoll = order?.status === 'pending' && !!attempt && attempt.status === 'pending' && !initialBusy && !initialError && !attemptFailed && !action;
  useEffect(() => {
    if (!canPoll || paused) return;
    let active = true;
    let pending = false;
    const controller = new AbortController();
    const timer = setInterval(async () => {
      if (pending) return;
      pending = true;
      try { const result = await api.order(id, controller.signal); if (active) { setOrder(result); setNetworkError(false); } }
      catch { if (active) setNetworkError(true); }
      finally { pending = false; }
    }, 3_000);
    const limit = setTimeout(() => { active = false; controller.abort(); clearInterval(timer); setPaused(true); }, 120_000);
    return () => { active = false; controller.abort(); clearInterval(timer); clearTimeout(limit); };
  }, [id, canPoll, paused, cycle]);

  useEffect(() => { if (!initialBusy && !initialError) setReload(n => n + 1); }, [initialBusy, initialError]);

  const runAction = async (type: 'attempt' | 'cancel') => {
    if (actionLock.current) return;
    actionLock.current = true; setAction(true); setActionError(''); clearInitialError();
    try {
      if (type === 'attempt') { await api.attempt(id); setAttemptFailed(false); } else await api.cancel(id);
      setOrder(await api.order(id)); setPaused(false); setCycle(n => n + 1);
    } catch {
      if (type === 'attempt') setAttemptFailed(true);
      setActionError(type === 'attempt' ? 'Não foi possível gerar o Pix. Tente novamente.' : 'Não foi possível cancelar o pedido. Tente novamente.');
      try { setOrder(await api.order(id)); } catch { /* Preserve the last known state. */ }
    } finally { actionLock.current = false; setAction(false); }
  };
  const copy = async () => {
    if (!attempt?.pix_copy_paste) return;
    try { await navigator.clipboard.writeText(attempt.pix_copy_paste); setCopied(true); }
    catch { setActionError('Não foi possível copiar. Selecione o código e copie manualmente.'); }
  };
  return { order, attempt, loadError, loading, networkError, paused, action, actionError, attemptFailed, copied, copy, runAction, reload: () => setReload(n => n + 1), resume: () => { setPaused(false); setCycle(n => n + 1); } };
}
