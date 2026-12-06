import Link from 'next/link';

export default function Home() {
  return (
    <div className="wrap" style={{ textAlign: 'center', paddingTop: 80 }}>
      <h1 style={{ fontSize: 48, color: '#6336D8' }}>pedida</h1>
      <p>Cardápio digital com pedidos pelo WhatsApp. Sem comissão.</p>
      <p style={{ marginTop: 24 }}>
        <Link className="btn" href="/login">Entrar ou criar conta</Link>
      </p>
    </div>
  );
}
