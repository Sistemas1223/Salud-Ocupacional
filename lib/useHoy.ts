'use client';

import { useEffect, useState } from 'react';

// El día de hoy en Lima (AAAA-MM-DD)
export const hoyLima = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date());

// Igual, pero cambia solo a la medianoche si la pantalla queda abierta
export function useHoy() {
  const [hoy, setHoy] = useState(hoyLima);
  useEffect(() => {
    const t = window.setInterval(() => setHoy(hoyLima()), 60_000);
    return () => window.clearInterval(t);
  }, []);
  return hoy;
}
