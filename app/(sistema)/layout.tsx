import Herramientas from './Herramientas';
import Submenu from './Submenu';

// El sistema: barra de arriba, el menú de módulos a la izquierda y la pantalla elegida a la derecha
export default function LayoutSistema({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="sl-barra">
        <div className="sl-marca"><span aria-hidden="true">✚</span> Salud Laboral AVS <small>Salud ocupacional</small></div>
        <Herramientas />
      </header>
      <div className="oc-marco">
        <Submenu />
        <main className="oc-contenido">{children}</main>
      </div>
    </>
  );
}
