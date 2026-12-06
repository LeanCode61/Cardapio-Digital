'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { Logo } from '@/lib/ui';

export default function Login() {
  const router = useRouter();
  const [mode, setMode] = useState<'entrar' | 'criar'>('entrar');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function enviar(e?: React.FormEvent) {
    e?.preventDefault();
    setErro(''); setMsg(''); setBusy(true);
    if (mode === 'criar') {
      const { data, error } = await supabase.auth.signUp({ email, password: senha, options: { emailRedirectTo: window.location.origin + '/painel' } });
      if (error) { setErro(error.message); setBusy(false); return; }
      if (!data.session) { setMsg('Conta criada. Confirme pelo e-mail que enviamos e depois entre.'); setBusy(false); return; }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
      if (error) { setErro('E-mail ou senha incorretos.'); setBusy(false); return; }
    }
    router.replace('/painel');
  }

  async function recuperar() {
    if (!email) { setErro('Digite seu e-mail primeiro.'); return; }
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + '/login' });
    if (error) setErro(error.message); else setMsg('Enviamos um link para redefinir a senha.');
  }

  return (
    <div className="auth">
      <aside className="auth-side">
        <Logo size={34} light />
        <div>
          <h2>Receba pedidos no WhatsApp e fique com 100% da venda.</h2>
          <ul style={{ paddingLeft: 18, marginTop: 20 }}>
            <li>Cardápio digital próprio, com link e QR Code</li>
            <li>Pedidos organizados em tempo real</li>
            <li>Mensalidade fixa, sem comissão por pedido</li>
          </ul>
        </div>
        <p style={{ color: '#A78BFA', fontSize: 13 }}>Seu negócio merece mais.</p>
      </aside>
      <main className="auth-form">
        <form className="auth-box" onSubmit={enviar}>
          <div className="auth-top"><Logo size={32} /></div>
          <h1 style={{ fontSize: 26, letterSpacing: '-0.02em' }}>{mode === 'entrar' ? 'Acesse sua conta' : 'Crie sua conta'}</h1>
          <p className="muted" style={{ margin: '6px 0 24px' }}>{mode === 'entrar' ? 'Entre para gerenciar seu cardápio e seus pedidos.' : 'Comece a receber pedidos em poucos minutos.'}</p>
          {erro && <div className="alert">{erro}</div>}
          {msg && <div className="alert ok">{msg}</div>}
          <label className="f">E-mail</label>
          <input className="in" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="voce@restaurante.com" />
          <label className="f">Senha</label>
          <input className="in" type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete={mode === 'entrar' ? 'current-password' : 'new-password'} placeholder="Mínimo de 6 caracteres" />
          <button className="btn block" type="submit" disabled={busy || !email || senha.length < 6}>{busy ? 'Aguarde...' : mode === 'entrar' ? 'Entrar' : 'Criar conta'}</button>
          <div className="row" style={{ justifyContent: 'space-between', marginTop: 16, fontSize: 14 }}>
            <a href="#" onClick={(e) => { e.preventDefault(); setErro(''); setMsg(''); setMode(mode === 'entrar' ? 'criar' : 'entrar'); }}>
              {mode === 'entrar' ? 'Criar uma conta' : 'Já tenho conta'}
            </a>
            {mode === 'entrar' && <a href="#" onClick={(e) => { e.preventDefault(); recuperar(); }}>Esqueci a senha</a>}
          </div>
        </form>
      </main>
    </div>
  );
}
