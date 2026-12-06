'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import { supabase, brl } from '@/lib/supabase';

type R = { id: string; name: string; slug: string; whatsapp: string; delivery_fee: number; min_order: number; is_open: boolean };
type Cat = { id: string; name: string };
type Prod = { id: string; category_id: string; name: string; description: string | null; price: number; image_url: string | null; sold_out: boolean };
type Order = {
  id: string; number: number; customer_name: string; customer_phone: string; type: string; address: string | null;
  table_number: string | null; payment: string | null; notes: string | null; subtotal: number; delivery_fee: number; total: number;
  status: string; created_at: string; order_items: { product_name: string; unit_price: number; quantity: number; notes: string | null }[];
};

const STATUS: Record<string, string> = { novo: 'Novo', preparo: 'Em preparo', saiu: 'Saiu para entrega', entregue: 'Entregue', cancelado: 'Cancelado' };
const TIPO: Record<string, string> = { entrega: 'Entrega', retirada: 'Retirada', local: 'Consumo no local' };

export default function Painel() {
  const router = useRouter();
  const [uid, setUid] = useState<string | null>(null);
  const [r, setR] = useState<R | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'produtos' | 'pedidos' | 'config'>('pedidos');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) router.replace('/login'); else setUid(data.session.user.id);
    });
  }, [router]);

  const loadR = useCallback(async () => {
    if (!uid) return;
    const { data } = await supabase.from('restaurants').select('*').eq('owner_id', uid).maybeSingle();
    setR(data as R | null); setLoading(false);
  }, [uid]);
  useEffect(() => { loadR(); }, [loadR]);

  async function sair() { await supabase.auth.signOut(); router.replace('/login'); }
  async function alternarAberto() {
    if (!r) return;
    await supabase.from('restaurants').update({ is_open: !r.is_open }).eq('id', r.id);
    loadR();
  }

  if (loading) return <div className="wrap">Carregando...</div>;
  if (!r) return <Criar uid={uid as string} onDone={loadR} />;

  return (
    <div className="wrap">
      <div className="row">
        <h1 className="grow" style={{ color: '#6336D8' }}>{r.name}</h1>
        <button className={r.is_open ? 'amarelo' : 'perigo'} onClick={alternarAberto}>{r.is_open ? 'Loja aberta' : 'Loja fechada'}</button>
        <button className="sec" onClick={sair}>Sair</button>
      </div>
      <div className="tabs">
        {(['pedidos', 'produtos', 'config'] as const).map((t) => (
          <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
            {t === 'pedidos' ? 'Pedidos' : t === 'produtos' ? 'Produtos' : 'Configurações'}
          </button>
        ))}
      </div>
      {tab === 'pedidos' && <Pedidos r={r} />}
      {tab === 'produtos' && <Produtos r={r} />}
      {tab === 'config' && <Config r={r} onSaved={loadR} />}
    </div>
  );
}

function Criar({ uid, onDone }: { uid: string; onDone: () => void }) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [erro, setErro] = useState('');
  const limpo = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  async function salvar() {
    setErro('');
    const { error } = await supabase.from('restaurants').insert({ owner_id: uid, name: name.trim(), slug: limpo(slug || name), whatsapp: whatsapp.replace(/\D/g, '') });
    if (error) setErro(error.code === '23505' ? 'Esse endereço já está em uso. Escolha outro.' : 'Não foi possível salvar. Confira os campos (endereço com 3 a 40 letras ou números).');
    else onDone();
  }
  return (
    <div className="wrap">
      <h1 style={{ color: '#6336D8' }}>Cadastre seu restaurante</h1>
      <div className="card">
        {erro && <div className="erro">{erro}</div>}
        <label>Nome do restaurante</label>
        <input value={name} onChange={(e) => { setName(e.target.value); if (!slug) setSlug(''); }} />
        <label>Endereço do cardápio (ex.: burger-do-ze)</label>
        <input value={slug || limpo(name)} onChange={(e) => setSlug(limpo(e.target.value))} />
        <label>WhatsApp com DDD (ex.: 71999999999)</label>
        <input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} inputMode="tel" />
        <button onClick={salvar} disabled={!name.trim() || whatsapp.replace(/\D/g, '').length < 10}>Criar restaurante</button>
      </div>
    </div>
  );
}

function Produtos({ r }: { r: R }) {
  const [cats, setCats] = useState<Cat[]>([]);
  const [prods, setProds] = useState<Prod[]>([]);
  const [novaCat, setNovaCat] = useState('');
  const [f, setF] = useState({ category_id: '', name: '', description: '', price: '', image_url: '' });

  const load = useCallback(async () => {
    const [c, p] = await Promise.all([
      supabase.from('categories').select('*').eq('restaurant_id', r.id).order('position'),
      supabase.from('products').select('*').eq('restaurant_id', r.id).order('created_at'),
    ]);
    setCats((c.data as Cat[]) ?? []); setProds((p.data as Prod[]) ?? []);
  }, [r.id]);
  useEffect(() => { load(); }, [load]);

  async function addCat() {
    await supabase.from('categories').insert({ restaurant_id: r.id, name: novaCat.trim(), position: cats.length });
    setNovaCat(''); load();
  }
  async function delCat(id: string) {
    if (confirm('Excluir esta categoria e todos os produtos dela?')) { await supabase.from('categories').delete().eq('id', id); load(); }
  }
  async function addProd() {
    await supabase.from('products').insert({
      restaurant_id: r.id, category_id: f.category_id || cats[0]?.id, name: f.name.trim(),
      description: f.description.trim() || null, price: Number(f.price.replace(',', '.')), image_url: f.image_url.trim() || null,
    });
    setF({ ...f, name: '', description: '', price: '', image_url: '' }); load();
  }
  async function esgotar(p: Prod) { await supabase.from('products').update({ sold_out: !p.sold_out }).eq('id', p.id); load(); }
  async function delProd(id: string) { if (confirm('Excluir este produto?')) { await supabase.from('products').delete().eq('id', id); load(); } }

  return (
    <>
      <div className="card">
        <h3>Nova categoria</h3>
        <div className="row"><input className="grow" placeholder="Ex.: Lanches" value={novaCat} onChange={(e) => setNovaCat(e.target.value)} />
          <button onClick={addCat} disabled={!novaCat.trim()}>Adicionar</button></div>
      </div>
      {cats.length > 0 && (
        <div className="card">
          <h3>Novo produto</h3>
          <select value={f.category_id || cats[0].id} onChange={(e) => setF({ ...f, category_id: e.target.value })}>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input placeholder="Nome" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <input placeholder="Descrição (opcional)" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          <input placeholder="Preço (ex.: 24,90)" inputMode="decimal" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} />
          <input placeholder="Link da foto (opcional)" value={f.image_url} onChange={(e) => setF({ ...f, image_url: e.target.value })} />
          <button onClick={addProd} disabled={!f.name.trim() || !(Number(f.price.replace(',', '.')) >= 0) || f.price === ''}>Adicionar produto</button>
        </div>
      )}
      {cats.map((c) => (
        <div className="card" key={c.id}>
          <div className="row"><h3 className="grow">{c.name}</h3><button className="sec" onClick={() => delCat(c.id)}>Excluir</button></div>
          {prods.filter((p) => p.category_id === c.id).map((p) => (
            <div className="row" key={p.id} style={{ marginTop: 10 }}>
              {p.image_url ? <img className="thumb" src={p.image_url} alt="" /> : <div className="thumb" />}
              <div className="grow"><b>{p.name}</b><br />{brl(p.price)}</div>
              <button className={p.sold_out ? 'perigo' : 'sec'} onClick={() => esgotar(p)}>{p.sold_out ? 'Esgotado' : 'Disponível'}</button>
              <button className="sec" onClick={() => delProd(p.id)}>Excluir</button>
            </div>
          ))}
        </div>
      ))}
    </>
  );
}

function Pedidos({ r }: { r: R }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [som, setSom] = useState(false);
  const somRef = useRef(false);
  const ctx = useRef<AudioContext | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.from('orders').select('*, order_items(*)').eq('restaurant_id', r.id).order('created_at', { ascending: false }).limit(100);
    setOrders((data as Order[]) ?? []);
  }, [r.id]);

  function beep() {
    if (!somRef.current || !ctx.current) return;
    const o = ctx.current.createOscillator(); o.frequency.value = 880; o.connect(ctx.current.destination);
    o.start(); o.stop(ctx.current.currentTime + 0.4);
  }
  useEffect(() => {
    load();
    const ch = supabase.channel('pedidos-' + r.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders', filter: `restaurant_id=eq.${r.id}` }, () => { load(); beep(); })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [r.id, load]);

  function ativarSom() { ctx.current = new AudioContext(); somRef.current = true; setSom(true); beep(); }
  async function mudar(id: string, status: string) { await supabase.from('orders').update({ status }).eq('id', id); load(); }

  return (
    <>
      <div className="row" style={{ marginBottom: 12 }}>
        <p className="grow muted">Novos pedidos aparecem aqui sozinhos.</p>
        <button className={som ? 'amarelo' : 'sec'} onClick={ativarSom}>{som ? 'Som ligado' : 'Ativar som'}</button>
      </div>
      {orders.length === 0 && <div className="card">Nenhum pedido ainda.</div>}
      {orders.map((o) => (
        <div className="card" key={o.id}>
          <div className="row">
            <h3 className="grow">#{o.number} · {o.customer_name}</h3>
            <span className={'badge ' + (o.status === 'entregue' ? 'ok' : o.status === 'cancelado' ? 'no' : '')}>{STATUS[o.status]}</span>
          </div>
          <p className="muted">{new Date(o.created_at).toLocaleString('pt-BR')} · {TIPO[o.type]} · {o.customer_phone}</p>
          {o.address && <p>Endereço: {o.address}</p>}
          {o.table_number && <p>Mesa: {o.table_number}</p>}
          {o.order_items.map((i, k) => <p key={k}>{i.quantity}x {i.product_name} · {brl(i.unit_price * i.quantity)}{i.notes ? ` (${i.notes})` : ''}</p>)}
          {o.notes && <p>Observação: {o.notes}</p>}
          <p>Pagamento: {o.payment || 'não informado'}</p>
          <p><b>Total: {brl(o.total)}</b> {o.delivery_fee > 0 && <span className="muted">(entrega {brl(o.delivery_fee)})</span>}</p>
          <select value={o.status} onChange={(e) => mudar(o.id, e.target.value)}>
            {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
      ))}
    </>
  );
}

function Config({ r, onSaved }: { r: R; onSaved: () => void }) {
  const [f, setF] = useState({ name: r.name, whatsapp: r.whatsapp, delivery_fee: String(r.delivery_fee), min_order: String(r.min_order) });
  const [qr, setQr] = useState('');
  const [ok, setOk] = useState(false);
  const link = typeof window !== 'undefined' ? `${window.location.origin}/r/${r.slug}` : '';

  useEffect(() => { if (link) QRCode.toDataURL(link, { width: 600, margin: 2 }).then(setQr); }, [link]);

  async function salvar() {
    await supabase.from('restaurants').update({
      name: f.name.trim(), whatsapp: f.whatsapp.replace(/\D/g, ''),
      delivery_fee: Number(f.delivery_fee.replace(',', '.')) || 0, min_order: Number(f.min_order.replace(',', '.')) || 0,
    }).eq('id', r.id);
    setOk(true); onSaved(); setTimeout(() => setOk(false), 2000);
  }
  return (
    <>
      <div className="card">
        <h3>Seu cardápio</h3>
        <p><a href={link} target="_blank" rel="noreferrer">{link}</a></p>
        <button className="sec" onClick={() => navigator.clipboard.writeText(link)}>Copiar link</button>
        {qr && <p style={{ marginTop: 12 }}><img src={qr} alt="QR Code do cardápio" width={200} /><br /><a download={`qrcode-${r.slug}.png`} href={qr}>Baixar QR Code (PNG)</a></p>}
      </div>
      <div className="card">
        <h3>Dados do restaurante</h3>
        <label>Nome</label><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <label>WhatsApp com DDD</label><input value={f.whatsapp} inputMode="tel" onChange={(e) => setF({ ...f, whatsapp: e.target.value })} />
        <label>Taxa de entrega (R$)</label><input value={f.delivery_fee} inputMode="decimal" onChange={(e) => setF({ ...f, delivery_fee: e.target.value })} />
        <label>Pedido mínimo (R$)</label><input value={f.min_order} inputMode="decimal" onChange={(e) => setF({ ...f, min_order: e.target.value })} />
        <button onClick={salvar}>{ok ? 'Salvo!' : 'Salvar'}</button>
      </div>
    </>
  );
}
