import React from 'react';

export function Logo({ size = 28, light = false }: { size?: number; light?: boolean }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
      <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
        <rect width="64" height="64" rx="18" fill="#6336D8" />
        <rect x="19" y="14" width="11" height="36" rx="5.5" fill="#fff" />
        <circle cx="37" cy="28" r="13" fill="#FF684A" />
        <circle cx="44" cy="47" r="4.5" fill="#FFC857" />
      </svg>
      <span style={{ fontWeight: 700, fontSize: size * 0.8, letterSpacing: '-0.03em', color: light ? '#fff' : '#111827' }}>pedida</span>
    </span>
  );
}

const P: Record<string, string> = {
  pedidos: 'M4 2v20l3-2 3 2 3-2 3 2 3-2V2l-3 2-3-2-3 2-3-2-3 2zM8 8h8M8 12h8M8 16h5',
  produtos: 'M3 6h18M3 12h18M3 18h12',
  config: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
  sair: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  lixo: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6',
  mais: 'M12 5v14M5 12h14',
  x: 'M18 6 6 18M6 6l12 12',
  voltar: 'M19 12H5M12 19l-7-7 7-7',
  ok: 'M20 6 9 17l-5-5',
  sacola: 'M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0',
  copiar: 'M9 9h11v11H9zM5 15H4V4h11v1',
  zap: 'M13 2 3 14h9l-1 8 10-12h-9l1-8z',
  som: 'M11 5 6 9H2v6h4l5 4V5zM15.5 8.5a5 5 0 0 1 0 7',
};
export function Icon({ n, s = 18 }: { n: keyof typeof P | string; s?: number }) {
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[n]} />
    </svg>
  );
}
