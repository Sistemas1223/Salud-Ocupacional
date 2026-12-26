# Salud Laboral AVS

Sistema de salud ocupacional, aparte del portal: Admisión, Empresas, Pacientes, Protocolos,
Exámenes médicos, Interconsultas y Resultados médicos.

## Cómo abrirlo

```bash
npm install      # solo la primera vez
npm run dev      # abre http://localhost:3100
```

Arriba a la derecha, **Datos ▾ › Cargar datos de ejemplo** llena todo con datos inventados para probar.

## Dónde se guardan los datos

Por ahora **no hay base de datos**: todo se guarda en el navegador donde se usa (localStorage).
Otra PC u otro navegador no ve esos datos. Para no perderlos: **Datos ▾ › Descargar respaldo**,
y para pasarlos a otro equipo: **Recuperar un respaldo…**

`lib/base.ts` es la base local. Responde a las mismas consultas que usaría Supabase, así que más
adelante se cambia solo ese archivo. `para-mas-adelante/esquema-supabase.sql` es un borrador de
las tablas y no se usa todavía.

## Pruebas

```bash
npm test
```
