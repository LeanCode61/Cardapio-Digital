'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function Login() {
  const router = useRouter();
  const [mode, setMode] = useState<'entrar' | 'criar'>('entrar');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function enviar() {
    setErro(''); setMsg(''); setBusy(true);
    if (mode === 'criar') {
      const { data, error } = await supabase.auth.signUp({ email, password: senha });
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
    <div className="wrap">
      <h1 style={{ color: '#6336D8' }}>pedida</h1>
      <div className="card">
        <h2>{mode === 'entrar' ? 'Entrar' : 'Criar conta'}</h2>
        {erro && <div className="erro">{erro}</div>}
        {msg && <div className="erro" style={{ background: '#c9f2d4' }}>{msg}</div>}
        <label>E-mail</label>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        <label>Senha (mínimo 6 caracteres)</label>
        <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete={mode === 'entrar' ? 'current-password' : 'new-password'} />
        <div className="row">
          <button onClick={enviar} disabled={busy || !email || senha.length < 6}>{mode === 'entrar' ? 'Entrar' : 'Criar conta'}</button>
          <button className="sec" onClick={() => setMode(mode === 'entrar' ? 'criar' : 'entrar')}>
            {mode === 'entrar' ? 'Quero criar conta' : 'Já tenho conta'}
          </button>
        </div>
        {mode === 'entrar' && <p style={{ marginTop: 12 }}><a href="#" onClick={(e) => { e.preventDefault(); recuperar(); }}>Esqueci a senha</a></p>}
      </div>
    </div>
  );
}
