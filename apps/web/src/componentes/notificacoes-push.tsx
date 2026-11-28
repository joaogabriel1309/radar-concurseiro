'use client';

import { useEffect, useState } from 'react';
import { Botao } from '@/componentes/ui';
import { requisitarApi } from '@/lib/api';

function base64ParaBytes(base64: string) {
  const preenchimento = '='.repeat((4 - (base64.length % 4)) % 4);
  const bruto = atob((base64 + preenchimento).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bruto, (c) => c.charCodeAt(0));
}

/** Ativa o Web Push do PWA (F6). No iPhone só funciona com o site na tela inicial. */
export function NotificacoesPush({ aoAtivar }: { aoAtivar: () => void }) {
  // Componente só roda no navegador (área logada), então dá para ler navigator no estado inicial.
  const [suportado] = useState(() => 'serviceWorker' in navigator && 'PushManager' in window);
  const [ios] = useState(
    () =>
      /iPhone|iPad/.test(navigator.userAgent) &&
      !window.matchMedia('(display-mode: standalone)').matches,
  );
  const [ativo, setAtivo] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (!suportado) return;
    navigator.serviceWorker
      .register(new URL('../lib/service-worker.js', import.meta.url), {
        scope: '/',
        updateViaCache: 'none',
      })
      .then((registro) => registro.pushManager.getSubscription())
      .then((inscricao) => setAtivo(!!inscricao));
  }, [suportado]);

  async function ativar() {
    setErro('');
    try {
      const { chave } = await requisitarApi<{ chave: string | null }>('/canais/push/chave');
      if (!chave) throw new Error('Push ainda não configurado no servidor (VAPID_PUBLICA).');
      const registro = await navigator.serviceWorker.ready;
      const inscricao = await registro.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: base64ParaBytes(chave),
      });
      await requisitarApi('/canais/push', { method: 'POST', json: inscricao.toJSON() });
      setAtivo(true);
      aoAtivar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível ativar as notificações.');
    }
  }

  return (
    <div className="flex flex-col gap-2 text-sm">
      {ios && (
        <p className="rounded-lg bg-sky-50 p-3 text-sky-900">
          No iPhone: toque em Compartilhar e depois em <strong>Adicionar à Tela de Início</strong>.
          Abra o Radar pelo ícone para ativar as notificações.
        </p>
      )}
      {!suportado ? (
        <p className="text-zinc-600">Este navegador não suporta notificações push.</p>
      ) : ativo ? (
        <p className="text-emerald-700">Notificações ativas neste aparelho.</p>
      ) : (
        <Botao onClick={ativar} className="self-start">
          Ativar notificações neste aparelho
        </Botao>
      )}
      {erro && <p className="text-red-700">{erro}</p>}
    </div>
  );
}
