'use client';
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase, brl, waLink } from '@/lib/supabase';

type R = { id: string; name: string; slug: string; whatsapp: string; delivery_fee: number; min_order: number; is_open: boolean };
type Cat = { id: string; name: string };
type Prod = { id: string; category_id: string; name: string; description: string | null; price: number; image_url: string | null; sold_out: boolean };
type Line = { p: Prod; qty: number; notes: string };

export default function Cardapio() {
  const { slug } = useParams<{ slug: string }>();
  const [r, setR] = useState<R | null>(null);
  const [cats, setCats] = useState<Cat[]>([]);
  const [prods, setProds] = useState<Prod[]>([]);
  const [state, setState] = useState<'carregando' | 'ok' | 'nao-encontrado'>('carregando');
  const [cart, setCart] = useState<Line[]>([]);
  const [step, setStep] = useState<'menu' | 'carrinho' | 'dados' | 'pronto'>('menu');
  const [sel, setSel] = useState<Prod | null>(null);
  const [selNotes, setSelNotes] = useState('');
  const [f, setF] = useState({ name: '', phone: '', type: 'entrega', address: '', table: '', payment: 'Dinheiro', notes: '' });
  const [erro, setErro] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ number: number; total: number; link: string } | null>(null);

  useEffect(() => {
    (async () => {
      const { data: rest } = await supabase.from('restaurants').select('*').eq('slug', slug).maybeSingle();
      if (!rest) { setState('nao-encontrado'); return; }
      const [c, p] = await Promise.all([
        supabase.from('categories').select('*').eq('restaurant_id', rest.id).order('position'),
        supabase.from('products').select('*').eq('restaurant_id', rest.id).order('created_at'),
      ]);
      setR(rest as R); setCats((c.data as Cat[]) ?? []); setProds((p.data as Prod[]) ?? []); setState('ok');
    })();
  }, [slug]);

  const subtotal = useMemo(() => cart.reduce((s, l) => s + l.p.price * l.qty, 0), [cart]);
  const taxa = r && f.type === 'entrega' ? Number(r.delivery_fee) : 0;
  const qtd = cart.reduce((s, l) => s + l.qty, 0);

  function adicionar() {
    if (!sel) return;
    setCart((c) => [...c, { p: sel, qty: 1, notes: selNotes.trim() }]);
    setSel(null); setSelNotes('');
  }
  const mudarQtd = (i: number, d: number) =>
    setCart((c) => c.map((l, k) => (k === i ? { ...l, qty: l.qty + d } : l)).filter((l) => l.qty > 0));

  async function enviar() {
    if (!r) return;
    setErro('');
    if (!f.name.trim() || f.phone.replace(/\D/g, '').length < 10) { setErro('Informe seu nome e telefone com DDD.'); return; }
    if (f.type === 'entrega' && !f.address.trim()) { setErro('Informe o endereço de entrega.'); return; }
    if (f.type === 'local' && !f.table.trim()) { setErro('Informe o número da mesa.'); return; }
    if (subtotal < Number(r.min_order)) { setErro(`O pedido mínimo é de ${brl(r.min_order)}.`); return; }
    setBusy(true);
    const { data, error } = await supabase.rpc('create_order', {
      p_slug: r.slug,
      p_order: {
        ...f, items: cart.map((l) => ({ product_id: l.p.id, quantity: l.qty, notes: l.notes })),
      },
    });
    setBusy(false);
    if (error) { setErro(error.message); return; }
    const o = data as { number: number; subtotal: number; fee: number; total: number };
    const linhas = cart.map((l) => `${l.qty}x ${l.p.name} – ${brl(l.p.price * l.qty)}${l.notes ? `\n  Obs: ${l.notes}` : ''}`).join('\n');
    const msg = [
      `Novo pedido #${o.number} – ${r.name}`, '',
      `Cliente: ${f.name}`, `Telefone: ${f.phone}`, `Tipo: ${f.type === 'entrega' ? 'Entrega' : f.type === 'retirada' ? 'Retirada' : 'Consumo no local'}`,
      f.type === 'entrega' ? `Endereço: ${f.address}` : '', f.type === 'local' ? `Mesa: ${f.table}` : '', '',
      linhas, '', `Subtotal: ${brl(o.subtotal)}`, o.fee > 0 ? `Entrega: ${brl(o.fee)}` : '', `Total: ${brl(o.total)}`, '',
      `Pagamento: ${f.payment}`, f.notes ? `Observação: ${f.notes}` : '',
    ].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n');
    const link = waLink(r.whatsapp, msg);
    setDone({ number: o.number, total: o.total, link }); setCart([]); setStep('pronto');
    window.open(link, '_blank');
  }

  if (state === 'carregando') return <div className="wrap">Carregando...</div>;
  if (state === 'nao-encontrado' || !r) return <div className="wrap"><h1>Restaurante não encontrado</h1><p>Confira o link e tente de novo.</p></div>;

  if (step === 'pronto' && done) {
    return (
      <div className="wrap" style={{ textAlign: 'center', paddingTop: 60 }}>
        <h1 style={{ color: '#6336D8' }}>Pedido #{done.number} enviado!</h1>
        <p>Total: <b>{brl(done.total)}</b></p>
        <p>Se o WhatsApp não abriu, toque no botão abaixo para enviar o pedido ao restaurante.</p>
        <a className="btn" href={done.link} target="_blank" rel="noreferrer">Abrir WhatsApp</a>
        <p style={{ marginTop: 20 }}><a href="#" onClick={(e) => { e.preventDefault(); setStep('menu'); }}>Fazer outro pedido</a></p>
      </div>
    );
  }

  if (step === 'carrinho' || step === 'dados') {
    return (
      <div className="wrap">
        <button className="sec" onClick={() => setStep(step === 'dados' ? 'carrinho' : 'menu')}>Voltar</button>
        <h1 style={{ marginTop: 12 }}>{step === 'carrinho' ? 'Seu pedido' : 'Finalizar'}</h1>
        {step === 'carrinho' && (
          <>
            {cart.length === 0 && <div className="card">Seu carrinho está vazio.</div>}
            {cart.map((l, i) => (
              <div className="card row" key={i}>
                <div className="grow"><b>{l.p.name}</b><br />{brl(l.p.price * l.qty)}{l.notes && <span className="muted"><br />{l.notes}</span>}</div>
                <button className="sec" onClick={() => mudarQtd(i, -1)} aria-label="Diminuir">−</button><b>{l.qty}</b>
                <button className="sec" onClick={() => mudarQtd(i, 1)} aria-label="Aumentar">+</button>
              </div>
            ))}
            <p><b>Subtotal: {brl(subtotal)}</b></p>
            <div className="bar"><button disabled={cart.length === 0 || !r.is_open} onClick={() => setStep('dados')}>{r.is_open ? 'Continuar' : 'Restaurante fechado'}</button></div>
          </>
        )}
        {step === 'dados' && (
          <div className="card">
            {erro && <div className="erro">{erro}</div>}
            <label>Seu nome</label><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" />
            <label>Telefone com DDD</label><input value={f.phone} inputMode="tel" onChange={(e) => setF({ ...f, phone: e.target.value })} autoComplete="tel" />
            <label>Como você quer receber?</label>
            <select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
              <option value="entrega">Entrega</option><option value="retirada">Retirada</option><option value="local">Consumo no local</option>
            </select>
            {f.type === 'entrega' && (<><label>Endereço completo</label><input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} autoComplete="street-address" /></>)}
            {f.type === 'local' && (<><label>Número da mesa</label><input value={f.table} onChange={(e) => setF({ ...f, table: e.target.value })} /></>)}
            <label>Forma de pagamento</label>
            <select value={f.payment} onChange={(e) => setF({ ...f, payment: e.target.value })}>
              <option>Dinheiro</option><option>Cartão na entrega</option><option>Pix (combinar pelo WhatsApp)</option>
            </select>
            <label>Observação (opcional)</label><textarea rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
            <p>Subtotal: {brl(subtotal)}{taxa > 0 && <><br />Entrega: {brl(taxa)}</>}</p>
            <p><b>Total: {brl(subtotal + taxa)}</b></p>
            <button disabled={busy || !r.is_open} onClick={enviar}>{busy ? 'Enviando...' : 'Enviar pedido pelo WhatsApp'}</button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="wrap">
      <div className="row"><h1 className="grow" style={{ color: '#6336D8' }}>{r.name}</h1><span className={'badge ' + (r.is_open ? 'ok' : 'no')}>{r.is_open ? 'Aberto' : 'Fechado'}</span></div>
      {!r.is_open && <div className="erro">No momento estamos fechados. Você pode ver o cardápio, mas não enviar pedidos.</div>}
      {cats.map((c) => (
        <div key={c.id}>
          <h2 style={{ marginTop: 20 }}>{c.name}</h2>
          {prods.filter((p) => p.category_id === c.id).map((p) => (
            <div className="card row" key={p.id} style={{ opacity: p.sold_out ? 0.55 : 1 }}>
              {p.image_url ? <img className="thumb" src={p.image_url} alt="" /> : <div className="thumb" />}
              <div className="grow"><b>{p.name}</b>{p.description && <p className="muted">{p.description}</p>}<b>{brl(p.price)}</b></div>
              {p.sold_out ? <span className="badge no">Esgotado</span> : <button disabled={!r.is_open} onClick={() => setSel(p)}>Adicionar</button>}
            </div>
          ))}
        </div>
      ))}
      {sel && (
        <div className="bar" style={{ top: 0, background: 'rgba(36,33,45,.6)', display: 'flex', alignItems: 'flex-end' }} onClick={() => setSel(null)}>
          <div className="card" style={{ width: '100%', maxWidth: 728, margin: '0 auto', borderRadius: '24px 24px 0 0' }} onClick={(e) => e.stopPropagation()}>
            <h3>{sel.name}</h3><p>{brl(sel.price)}</p>
            <input placeholder="Observação (ex.: sem cebola)" value={selNotes} onChange={(e) => setSelNotes(e.target.value)} />
            <button onClick={adicionar} style={{ width: '100%' }}>Adicionar ao carrinho</button>
          </div>
        </div>
      )}
      {qtd > 0 && !sel && <div className="bar"><button onClick={() => setStep('carrinho')}>Ver carrinho · {qtd} {qtd === 1 ? 'item' : 'itens'} · {brl(subtotal)}</button></div>}
    </div>
  );
}
