import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string
);

export const brl = (n: number) => Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const waLink = (phone: string, text: string) => {
  const d = phone.replace(/\D/g, '');
  const full = d.startsWith('55') && d.length >= 12 ? d : '55' + d;
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`;
};
