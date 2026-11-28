'use client';

import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Botao, Campo, Erro, Painel } from '@/componentes/ui';
import { requisitarApi } from '@/lib/api';

export default function Entrar() {
  const [email, setEmail] = useState('');
  const login = useMutation({
    mutationFn: () => requisitarApi('/auth/login', { method: 'POST', json: { email } }),
  });

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 px-6 py-16">
      <Link href="/" className="font-bold text-emerald-700">
        Radar do Concurseiro
      </Link>
      <Painel titulo="Entrar ou criar conta">
        {login.isSuccess ? (
          <p className="text-sm text-zinc-700">
            Enviamos um link de acesso para <strong>{email}</strong>. Ele vale por 15 minutos.
          </p>
        ) : (
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              login.mutate();
            }}
          >
            <Campo
              rotulo="Seu e-mail"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoFocus
            />
            {login.isError && <Erro erro={login.error} />}
            <Botao disabled={login.isPending}>
              {login.isPending ? 'Enviando…' : 'Receber link de acesso'}
            </Botao>
            <p className="text-xs text-zinc-500">
              Ao continuar você aceita os{' '}
              <Link href="/termos" className="underline">
                termos de uso
              </Link>{' '}
              e a{' '}
              <Link href="/privacidade" className="underline">
                política de privacidade
              </Link>
              .
            </p>
          </form>
        )}
      </Painel>
    </main>
  );
}
