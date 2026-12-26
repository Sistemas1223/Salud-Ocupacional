import type { Metadata } from 'next';
import './estilos/base.css';
import './estilos/modulos.css';

export const metadata: Metadata = {
  title: 'Salud Laboral AVS',
  description: 'Admisión, empresas, pacientes, protocolos, exámenes médicos, interconsultas y resultados',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
