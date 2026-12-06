'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import { supabase, brl, waLink } from '@/lib/supabase';
import { Logo, Icon } from '@/lib/ui';

type R = { id: string; name: string; slug: string; whatsapp: string; delivery_fee: number; min_order: number; is_open: boolean };
type Cat = { id: string; name: string };
type Prod = { id: string; category_id: string; name: string; description: string | null; price: number; image_url: string | null; sold_out: boolean };
type Order = {
  id: string; number: number; customer_name: string; customer_phone: string; type: string; address: string | null;
  table_number: string | null; payment: string | null; notes: string | null; subtotal: number; delivery_fee: number; total: number;
  status: string; created_at: string; order_items: { product_name: string; unit_price: number; quantity: number; notes: string | null }[];
};
type Tab = 'pedidos' | 'produtos' | 'config';

const STATUS: Record<string, string> = { novo: 'Novo', preparo: 'Em preparo', saiu: 'Saiu para entrega', entregue: 'Entregue', cancelado: 'Cancelado' };
const TIPO: Record<string, string> = { entrega: 'Entrega', retirada: 'Retirada', local: 'Consumo no local' };
const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'pedidos', label: 'Pedidos', icon: 'pedidos' }, { id: 'produtos', label: 'Produtos', icon: 'produtos' }, { id: 'config', label: 'Configurações', icon: 'config' },
];

export default function Painel() {
  const router = useRouter();
  const [uid, setUid] = useState<string | null>(null);
  const [r, setR] = useState<R | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('pedidos');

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

  if (loading) return <div style={{ padding: 40 }} className="muted">Carregando...</div>;
  if (!r) return <Criar uid={uid as string} onDone={loadR} />;

  const Abrir = (
    <div className="row" style={{ justifyContent: 'space-between' }}>
      <span style={{ fontSize: 13, fontWeight: 600 }}>{r.is_open ? 'Loja aberta' : 'Loja fechada'}</span>
      <button className={'switch' + (r.is_open ? ' on' : '')} onClick={alternarAberto} aria-label="Abrir ou fechar a loja" />
    </div>
  );

  return (
    <>
      <aside className="side">
        <div style={{ padding: '0 4px' }}><Logo size={28} /></div>
        <div className="rest">
          <b style={{ display: 'block', fontSize: 14 }}>{r.name}</b>
          <a href={`/r/${r.slug}`} target="_blank" rel="noreferrer" className="muted">/r/{r.slug}</a>
        </div>
        {TABS.map((t) => <button key={t.id} className={'nav' + (tab === t.id ? ' on' : '')} onClick={() => setTab(t.id)}><Icon n={t.icon} />{t.label}</button>)}
        <div style={{ marginTop: 'auto' }}>
          <div className="card" style={{ padding: 12, marginBottom: 8 }}>{Abrir}</div>
          <button className="nav" onClick={sair}><Icon n="sair" />Sair</button>
        </div>
      </aside>

      <header className="topbar">
        <Logo size={24} />
        <div className="row"><span style={{ fontSize: 13, fontWeight: 600 }}>{r.is_open ? 'Aberta' : 'Fechada'}</span>
          <button className={'switch' + (r.is_open ? ' on' : '')} onClick={alternarAberto} aria-label="Abrir ou fechar a loja" /></div>
      </header>

      <main className="main">
        {tab === 'pedidos' && <Pedidos r={r} />}
        {tab === 'produtos' && <Produtos r={r} />}
        {tab === 'config' && <Config r={r} onSaved={loadR} onSair={sair} />}
      </main>

      <nav className="tabbar">
        {TABS.map((t) => <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}><Icon n={t.icon} s={20} />{t.label === 'Configurações' ? 'Ajustes' : t.label}</button>)}
      </nav>
    </>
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
    if (error) setErro(error.code === '23505' ? 'Esse endereço já está em uso. Escolha outro.' : 'Não foi possível salvar. O endereço precisa ter de 3 a 40 letras ou números.');
    else onDone();
  }
  return (
    <div style={{ maxWidth: 440, margin: '0 auto', padding: '48px 20px' }}>
      <Logo size={32} />
      <h1 style={{ fontSize: 24, margin: '28px 0 6px', letterSpacing: '-0.02em' }}>Cadastre seu restaurante</h1>
      <p className="muted" style={{ marginBottom: 20 }}>São só três informações para começar.</p>
      <div className="card">
        {erro && <div className="alert">{erro}</div>}
        <label className="f">Nome do restaurante</label>
        <input className="in" value={name} onChange={(e) => setName(e.target.value)} />
        <label className="f">Endereço do cardápio</label>
        <input className="in" value={slug || limpo(name)} onChange={(e) => setSlug(limpo(e.target.value))} />
        <label className="f">WhatsApp com DDD</label>
        <input className="in" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} inputMode="tel" placeholder="71999999999" />
        <button className="btn block" onClick={salvar} disabled={!name.trim() || whatsapp.replace(/\D/g, '').length < 10}>Criar restaurante</button>
      </div>
    </div>
  );
}

function Pedidos({ r }: { r: R }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [filtro, setFiltro] = useState('todos');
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
  const proximo = (o: Order): [string, string] | null =>
    o.status === 'novo' ? ['preparo', 'Iniciar preparo'] :
    o.status === 'preparo' ? (o.type === 'entrega' ? ['saiu', 'Saiu para entrega'] : ['entregue', 'Concluir']) :
    o.status === 'saiu' ? ['entregue', 'Concluir'] : null;

  const hoje = orders.filter((o) => new Date(o.created_at).toDateString() === new Date().toDateString());
  const fatur = hoje.filter((o) => o.status !== 'cancelado').reduce((s, o) => s + Number(o.total), 0);
  const andamento = orders.filter((o) => ['novo', 'preparo', 'saiu'].includes(o.status)).length;
  const lista = filtro === 'todos' ? orders : orders.filter((o) => o.status === filtro);

  return (
    <>
      <div className="page-h">
        <h1>Pedidos</h1>
        <button className={'btn sm ' + (som ? '' : 'ghost')} onClick={ativarSom}><Icon n="som" s={16} />{som ? 'Som ligado' : 'Ativar som'}</button>
      </div>
      <div className="stats">
        <div className="stat"><b>{hoje.length}</b><span>Pedidos hoje</span></div>
        <div className="stat"><b>{brl(fatur)}</b><span>Vendas hoje</span></div>
        <div className="stat"><b>{andamento}</b><span>Em andamento</span></div>
      </div>
      <div className="chips">
        {['todos', 'novo', 'preparo', 'saiu', 'entregue', 'cancelado'].map((s) => (
          <button key={s} className={'chip' + (filtro === s ? ' on' : '')} onClick={() => setFiltro(s)}>{s === 'todos' ? 'Todos' : STATUS[s]}</button>
        ))}
      </div>
      {lista.length === 0 && <div className="card muted" style={{ textAlign: 'center', padding: 36 }}>Nenhum pedido por aqui. Os novos pedidos aparecem sozinhos.</div>}
      {lista.map((o) => {
        const nx = proximo(o);
        return (
          <div className={'card order ' + o.status} key={o.id}>
            <div className="row wrapx">
              <div className="grow"><b style={{ fontSize: 16 }}>#{o.number} · {o.customer_name}</b>
                <div className="muted">{new Date(o.created_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · {TIPO[o.type]}</div></div>
              <span className={'pill ' + o.status}>{STATUS[o.status]}</span>
            </div>
            <div className="items">
              {o.order_items.map((i, k) => (
                <div className="row" key={k} style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <span>{i.quantity}x {i.product_name}{i.notes && <span className="muted"> · {i.notes}</span>}</span><span>{brl(i.unit_price * i.quantity)}</span>
                </div>
              ))}
            </div>
            {o.address && <p style={{ fontSize: 14 }}><b>Endereço:</b> {o.address}</p>}
            {o.table_number && <p style={{ fontSize: 14 }}><b>Mesa:</b> {o.table_number}</p>}
            {o.notes && <p style={{ fontSize: 14 }}><b>Observação:</b> {o.notes}</p>}
            <p style={{ fontSize: 14 }}><b>Pagamento:</b> {o.payment || 'não informado'} · <b>Total {brl(o.total)}</b>{o.delivery_fee > 0 && <span className="muted"> (entrega {brl(o.delivery_fee)})</span>}</p>
            <div className="row wrapx" style={{ marginTop: 14 }}>
              {nx && <button className="btn sm" onClick={() => mudar(o.id, nx[0])}>{nx[1]}</button>}
              <a className="btn sm ghost" href={waLink(o.customer_phone, `Olá ${o.customer_name}, sobre o seu pedido #${o.number}:`)} target="_blank" rel="noreferrer">Falar com o cliente</a>
              {!['entregue', 'cancelado'].includes(o.status) && <button className="btn sm danger" onClick={() => confirm('Cancelar este pedido?') && mudar(o.id, 'cancelado')}>Cancelar</button>}
            </div>
          </div>
        );
      })}
    </>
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
  async function delCat(id: string) { if (confirm('Excluir esta categoria e todos os produtos dela?')) { await supabase.from('categories').delete().eq('id', id); load(); } }
  async function addProd() {
    await supabase.from('products').insert({
      restaurant_id: r.id, category_id: f.category_id || cats[0]?.id, name: f.name.trim(),
      description: f.description.trim() || null, price: Number(f.price.replace(',', '.')), image_url: f.image_url.trim() || null,
    });
    setF({ ...f, name: '', description: '', price: '', image_url: '' }); load();
  }
  async function esgotar(p: Prod) { await supabase.from('products').update({ sold_out: !p.sold_out }).eq('id', p.id); load(); }
  async function delProd(id: string) { if (confirm('Excluir este produto?')) { await supabase.from('products').delete().eq('id', id); load(); } }
  const precoOk = f.price !== '' && Number(f.price.replace(',', '.')) >= 0;

  return (
    <>
      <div className="page-h"><h1>Produtos</h1></div>
      <div className="card">
        <h3 style={{ fontSize: 15, marginBottom: 12 }}>Nova categoria</h3>
        <div className="row"><input className="in grow" style={{ marginBottom: 0 }} placeholder="Ex.: Lanches" value={novaCat} onChange={(e) => setNovaCat(e.target.value)} />
          <button className="btn" onClick={addCat} disabled={!novaCat.trim()}><Icon n="mais" s={16} />Adicionar</button></div>
      </div>
      {cats.length > 0 && (
        <div className="card">
          <h3 style={{ fontSize: 15, marginBottom: 12 }}>Novo produto</h3>
          <div className="grid2">
            <div><label className="f">Categoria</label>
              <select className="in" value={f.category_id || cats[0].id} onChange={(e) => setF({ ...f, category_id: e.target.value })}>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <div><label className="f">Preço (R$)</label><input className="in" inputMode="decimal" placeholder="24,90" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></div>
          </div>
          <label className="f">Nome</label><input className="in" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <label className="f">Descrição</label><input className="in" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          <label className="f">Link da foto (opcional)</label><input className="in" value={f.image_url} onChange={(e) => setF({ ...f, image_url: e.target.value })} />
          <button className="btn" onClick={addProd} disabled={!f.name.trim() || !precoOk}>Adicionar produto</button>
        </div>
      )}
      {cats.map((c) => (
        <div className="card" key={c.id}>
          <div className="row"><h3 className="grow" style={{ fontSize: 16 }}>{c.name}</h3>
            <button className="btn sm danger" onClick={() => delCat(c.id)}>Excluir categoria</button></div>
          {prods.filter((p) => p.category_id === c.id).length === 0 && <p className="muted" style={{ marginTop: 10 }}>Nenhum produto nesta categoria.</p>}
          {prods.filter((p) => p.category_id === c.id).map((p) => (
            <div className="prod" key={p.id}>
              {p.image_url ? <img className="thumb" src={p.image_url} alt="" /> : <div className="thumb" />}
              <div className="grow"><b>{p.name}</b><div className="muted">{brl(p.price)}</div></div>
              <span className="muted" style={{ fontSize: 12 }}>{p.sold_out ? 'Esgotado' : 'Disponível'}</span>
              <button className={'switch' + (p.sold_out ? '' : ' on')} onClick={() => esgotar(p)} aria-label="Disponível ou esgotado" />
              <button className="btn ghost icon-btn" onClick={() => delProd(p.id)} aria-label="Excluir produto"><Icon n="lixo" s={16} /></button>
            </div>
          ))}
        </div>
      ))}
    </>
  );
}

function Config({ r, onSaved, onSair }: { r: R; onSaved: () => void; onSair: () => void }) {
  const [f, setF] = useState({ name: r.name, whatsapp: r.whatsapp, delivery_fee: String(r.delivery_fee), min_order: String(r.min_order) });
  const [qr, setQr] = useState('');
  const [ok, setOk] = useState(false);
  const [copiado, setCopiado] = useState(false);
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
      <div className="page-h"><h1>Configurações</h1></div>
      <div className="card">
        <h3 style={{ fontSize: 15, marginBottom: 12 }}>Seu cardápio</h3>
        <div className="row wrapx" style={{ alignItems: 'flex-start', gap: 20 }}>
          {qr && <img src={qr} alt="QR Code do cardápio" width={140} height={140} style={{ borderRadius: 10, border: '1px solid var(--border)' }} />}
          <div className="grow">
            <p style={{ wordBreak: 'break-all', marginBottom: 12 }}><a href={link} target="_blank" rel="noreferrer">{link}</a></p>
            <div className="row wrapx">
              <button className="btn sm ghost" onClick={() => { navigator.clipboard.writeText(link); setCopiado(true); setTimeout(() => setCopiado(false), 1500); }}>
                <Icon n={copiado ? 'ok' : 'copiar'} s={15} />{copiado ? 'Copiado' : 'Copiar link'}</button>
              {qr && <a className="btn sm ghost" download={`qrcode-${r.slug}.png`} href={qr}>Baixar QR Code</a>}
            </div>
          </div>
        </div>
      </div>
      <div className="card">
        <h3 style={{ fontSize: 15, marginBottom: 12 }}>Dados do restaurante</h3>
        <div className="grid2">
          <div><label className="f">Nome</label><input className="in" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          <div><label className="f">WhatsApp com DDD</label><input className="in" value={f.whatsapp} inputMode="tel" onChange={(e) => setF({ ...f, whatsapp: e.target.value })} /></div>
          <div><label className="f">Taxa de entrega (R$)</label><input className="in" value={f.delivery_fee} inputMode="decimal" onChange={(e) => setF({ ...f, delivery_fee: e.target.value })} /></div>
          <div><label className="f">Pedido mínimo (R$)</label><input className="in" value={f.min_order} inputMode="decimal" onChange={(e) => setF({ ...f, min_order: e.target.value })} /></div>
        </div>
        <button className="btn" onClick={salvar}>{ok ? 'Salvo' : 'Salvar alterações'}</button>
      </div>
      <button className="btn ghost block" onClick={onSair} style={{ marginTop: 16 }}><Icon n="sair" s={16} />Sair da conta</button>
    </>
  );
}
