'use client';
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase, brl, waLink } from '@/lib/supabase';
import { Icon } from '@/lib/ui';

type R = { id: string; name: string; slug: string; whatsapp: string; delivery_fee: number; min_order: number; is_open: boolean };
type Cat = { id: string; name: string };
type Prod = { id: string; category_id: string; name: string; description: string | null; price: number; image_url: string | null; sold_out: boolean };
type Line = { p: Prod; qty: number; notes: string };
const TIPOS: [string, string][] = [['entrega', 'Entrega'], ['retirada', 'Retirada'], ['local', 'No local']];
const PAGTOS = ['Dinheiro', 'Cartão na entrega', 'Pix (combinar pelo WhatsApp)'];

export default function Cardapio() {
  const { slug } = useParams<{ slug: string }>();
  const [r, setR] = useState<R | null>(null);
  const [cats, setCats] = useState<Cat[]>([]);
  const [prods, setProds] = useState<Prod[]>([]);
  const [state, setState] = useState<'carregando' | 'ok' | 'nao-encontrado'>('carregando');
  const [cart, setCart] = useState<Line[]>([]);
  const [step, setStep] = useState<'menu' | 'carrinho' | 'dados' | 'pronto'>('menu');
  const [sel, setSel] = useState<Prod | null>(null);
  const [selQty, setSelQty] = useState(1);
  const [selNotes, setSelNotes] = useState('');
  const [ativa, setAtiva] = useState('');
  const [f, setF] = useState({ name: '', phone: '', type: 'entrega', address: '', table: '', payment: PAGTOS[0], notes: '' });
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
      setAtiva(((c.data as Cat[]) ?? [])[0]?.id ?? '');
    })();
  }, [slug]);

  const subtotal = useMemo(() => cart.reduce((s, l) => s + l.p.price * l.qty, 0), [cart]);
  const taxa = r && f.type === 'entrega' ? Number(r.delivery_fee) : 0;
  const qtd = cart.reduce((s, l) => s + l.qty, 0);

  function abrir(p: Prod) { setSel(p); setSelQty(1); setSelNotes(''); }
  function adicionar() {
    if (!sel) return;
    setCart((c) => [...c, { p: sel, qty: selQty, notes: selNotes.trim() }]);
    setSel(null);
  }
  const mudarQtd = (i: number, d: number) => setCart((c) => c.map((l, k) => (k === i ? { ...l, qty: l.qty + d } : l)).filter((l) => l.qty > 0));
  function irPara(id: string) { setAtiva(id); document.getElementById('cat-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

  async function enviar() {
    if (!r) return;
    setErro('');
    if (!f.name.trim() || f.phone.replace(/\D/g, '').length < 10) { setErro('Informe seu nome e telefone com DDD.'); return; }
    if (f.type === 'entrega' && !f.address.trim()) { setErro('Informe o endereço de entrega.'); return; }
    if (f.type === 'local' && !f.table.trim()) { setErro('Informe o número da mesa.'); return; }
    if (subtotal < Number(r.min_order)) { setErro(`O pedido mínimo é de ${brl(r.min_order)}.`); return; }
    setBusy(true);
    const { data, error } = await supabase.rpc('create_order', {
      p_slug: r.slug, p_order: { ...f, items: cart.map((l) => ({ product_id: l.p.id, quantity: l.qty, notes: l.notes })) },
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

  if (state === 'carregando') return <div className="pub" style={{ padding: 40 }}><p className="muted">Carregando cardápio...</p></div>;
  if (state === 'nao-encontrado' || !r) return <div className="pub" style={{ padding: 40 }}><h1 style={{ fontSize: 22 }}>Restaurante não encontrado</h1><p className="muted" style={{ marginTop: 8 }}>Confira o link e tente de novo.</p></div>;

  if (step === 'pronto' && done) {
    return (
      <div className="pub" style={{ padding: '64px 24px', textAlign: 'center' }}>
        <div style={{ width: 56, height: 56, borderRadius: '50%', background: '#DCFCE7', color: '#16A34A', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Icon n="ok" s={28} /></div>
        <h1 style={{ fontSize: 24, margin: '16px 0 6px', letterSpacing: '-0.02em' }}>Pedido #{done.number} registrado</h1>
        <p className="muted">Total de {brl(done.total)}. Envie a mensagem pelo WhatsApp para o restaurante receber o pedido.</p>
        <div style={{ display: 'grid', gap: 10, maxWidth: 320, margin: '24px auto 0' }}>
          <a className="btn" href={done.link} target="_blank" rel="noreferrer"><Icon n="zap" s={16} />Abrir WhatsApp</a>
          <button className="btn ghost" onClick={() => setStep('menu')}>Fazer outro pedido</button>
        </div>
      </div>
    );
  }

  if (step === 'carrinho' || step === 'dados') {
    return (
      <div className="pub">
        <div className="row" style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
          <button className="btn ghost icon-btn" onClick={() => setStep(step === 'dados' ? 'carrinho' : 'menu')} aria-label="Voltar"><Icon n="voltar" s={18} /></button>
          <b style={{ fontSize: 16 }}>{step === 'carrinho' ? 'Sua sacola' : 'Finalizar pedido'}</b>
        </div>
        <div style={{ padding: 20 }}>
          {step === 'carrinho' && (
            <>
              {cart.length === 0 && <p className="muted">Sua sacola está vazia.</p>}
              {cart.map((l, i) => (
                <div className="row" key={i} style={{ padding: '12px 0', borderBottom: '1px solid #F3F4F6', alignItems: 'flex-start' }}>
                  <div className="grow"><b>{l.p.name}</b>{l.notes && <div className="muted">{l.notes}</div>}<div style={{ marginTop: 2 }}>{brl(l.p.price * l.qty)}</div></div>
                  <div className="qty"><button onClick={() => mudarQtd(i, -1)} aria-label="Diminuir">−</button><b>{l.qty}</b><button onClick={() => mudarQtd(i, 1)} aria-label="Aumentar">+</button></div>
                </div>
              ))}
              <div className="sum"><div className="t"><span>Subtotal</span><span>{brl(subtotal)}</span></div></div>
              <button className="btn block" style={{ marginTop: 16, height: 48 }} disabled={cart.length === 0 || !r.is_open} onClick={() => setStep('dados')}>{r.is_open ? 'Continuar' : 'Restaurante fechado'}</button>
            </>
          )}
          {step === 'dados' && (
            <>
              {erro && <div className="alert">{erro}</div>}
              <label className="f">Como você quer receber?</label>
              <div className="seg">{TIPOS.map(([v, l]) => <button key={v} className={f.type === v ? 'on' : ''} onClick={() => setF({ ...f, type: v })}>{l}</button>)}</div>
              <label className="f">Seu nome</label><input className="in" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" />
              <label className="f">Telefone com DDD</label><input className="in" value={f.phone} inputMode="tel" onChange={(e) => setF({ ...f, phone: e.target.value })} autoComplete="tel" />
              {f.type === 'entrega' && (<><label className="f">Endereço completo</label><input className="in" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} autoComplete="street-address" /></>)}
              {f.type === 'local' && (<><label className="f">Número da mesa</label><input className="in" value={f.table} onChange={(e) => setF({ ...f, table: e.target.value })} /></>)}
              <label className="f">Forma de pagamento</label>
              <select className="in" value={f.payment} onChange={(e) => setF({ ...f, payment: e.target.value })}>{PAGTOS.map((p) => <option key={p}>{p}</option>)}</select>
              <label className="f">Observação (opcional)</label><textarea className="in" rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
              <div className="sum">
                <div><span>Subtotal</span><span>{brl(subtotal)}</span></div>
                {taxa > 0 && <div><span>Entrega</span><span>{brl(taxa)}</span></div>}
                <div className="t"><span>Total</span><span>{brl(subtotal + taxa)}</span></div>
              </div>
              <button className="btn block" style={{ marginTop: 16, height: 48 }} disabled={busy || !r.is_open} onClick={enviar}>{busy ? 'Enviando...' : 'Enviar pedido pelo WhatsApp'}</button>
              <p className="muted" style={{ textAlign: 'center', marginTop: 10 }}>Pagamento feito diretamente com o restaurante.</p>
            </>
          )}
        </div>
      </div>
    );
  }

  const info = [r.delivery_fee > 0 ? `Entrega ${brl(r.delivery_fee)}` : 'Entrega grátis', r.min_order > 0 ? `Pedido mínimo ${brl(r.min_order)}` : null].filter(Boolean).join(' · ');
  return (
    <div className="pub">
      <div className="cover" />
      <div className="pub-h">
        <div className="avatar">{r.name.trim().charAt(0).toUpperCase()}</div>
        <div className="row wrapx" style={{ marginTop: 10 }}>
          <h1 className="grow" style={{ fontSize: 22, letterSpacing: '-0.02em' }}>{r.name}</h1>
          <span className={'pill ' + (r.is_open ? 'entregue' : 'cancelado')}>{r.is_open ? 'Aberto agora' : 'Fechado'}</span>
        </div>
        <p className="muted" style={{ marginTop: 4 }}>{info}</p>
      </div>
      {!r.is_open && <div className="alert" style={{ margin: '0 20px 12px' }}>No momento estamos fechados. Você pode ver o cardápio, mas não enviar pedidos.</div>}
      {cats.length > 0 && <div className="catnav">{cats.map((c) => <button key={c.id} className={ativa === c.id ? 'on' : ''} onClick={() => irPara(c.id)}>{c.name}</button>)}</div>}
      {cats.map((c) => (
        <section key={c.id} id={'cat-' + c.id} style={{ scrollMarginTop: 56 }}>
          <h2 className="sec-t">{c.name}</h2>
          {prods.filter((p) => p.category_id === c.id).map((p) => (
            <button className={'item' + (p.sold_out || !r.is_open ? ' off' : '')} key={p.id} disabled={p.sold_out || !r.is_open} onClick={() => abrir(p)}>
              <div className="grow"><div className="nm">{p.name}</div>{p.description && <div className="ds">{p.description}</div>}
                <b>{brl(p.price)}</b>{p.sold_out && <span className="pill cancelado" style={{ marginLeft: 8 }}>Esgotado</span>}</div>
              {p.image_url ? <img src={p.image_url} alt="" /> : <div className="ph" />}
            </button>
          ))}
        </section>
      ))}
      {cats.length === 0 && <p className="muted" style={{ padding: 20 }}>O cardápio ainda está sendo preparado.</p>}
      <p className="muted" style={{ textAlign: 'center', padding: '28px 0 0', fontSize: 12 }}>Cardápio digital por pedida</p>

      {sel && (
        <div className="sheet-bg" onClick={() => setSel(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            {sel.image_url && <img src={sel.image_url} alt="" style={{ width: '100%', height: 190, objectFit: 'cover', borderRadius: 12, marginBottom: 14 }} />}
            <div className="row" style={{ alignItems: 'flex-start' }}><h3 className="grow" style={{ fontSize: 18 }}>{sel.name}</h3>
              <button className="btn ghost icon-btn" onClick={() => setSel(null)} aria-label="Fechar"><Icon n="x" s={16} /></button></div>
            {sel.description && <p className="muted" style={{ margin: '6px 0 12px' }}>{sel.description}</p>}
            <label className="f" style={{ marginTop: 8 }}>Observação</label>
            <input className="in" placeholder="Ex.: sem cebola" value={selNotes} onChange={(e) => setSelNotes(e.target.value)} />
            <div className="row">
              <div className="qty"><button onClick={() => setSelQty(Math.max(1, selQty - 1))} aria-label="Diminuir">−</button><b>{selQty}</b><button onClick={() => setSelQty(Math.min(50, selQty + 1))} aria-label="Aumentar">+</button></div>
              <button className="btn grow" style={{ height: 46 }} onClick={adicionar}>Adicionar · {brl(sel.price * selQty)}</button>
            </div>
          </div>
        </div>
      )}
      {qtd > 0 && !sel && (
        <div className="cart-bar"><button className="btn" onClick={() => setStep('carrinho')}>
          <span className="row" style={{ gap: 8 }}><Icon n="sacola" s={18} />Ver sacola · {qtd} {qtd === 1 ? 'item' : 'itens'}</span><span>{brl(subtotal)}</span></button></div>
      )}
    </div>
  );
}
