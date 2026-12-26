// Los errores de la base vienen en inglés y técnicos: aquí se pasan a un español que se entienda.
// Si ya vienen en español (los mensajes propios de los SQL), se dejan tal cual.

const TRADUCCIONES: [RegExp, string][] = [
  [/foreign key constraint/i, 'No se pudo completar porque hay otros datos conectados a esto. Recarga la página e intenta otra vez; si sigue, avisa al administrador.'],
  [/duplicate key|unique constraint/i, 'Ya existe uno igual (por ejemplo, el mismo código o nombre). Usa otro.'],
  [/row-level security|permission denied|not allowed/i, 'No tienes permiso para hacer esto.'],
  [/violates check constraint/i, 'Uno de los datos no tiene el formato correcto. Revisa lo que escribiste.'],
  [/violates not-null constraint|null value in column/i, 'Falta completar un dato obligatorio.'],
  [/value too long/i, 'El texto es demasiado largo.'],
  [/column .* does not exist|relation .* does not exist|could not find the .* column/i, 'Falta actualizar la base de datos: un administrador debe correr los últimos archivos SQL del portal.'],
  [/failed to fetch|network|fetch failed|timeout/i, 'Se cortó la conexión. Revisa el internet e intenta otra vez.'],
  [/jwt|token|not authenticated/i, 'Tu sesión venció. Vuelve a entrar al portal.'],
];

export function errorLegible(mensaje: string): string {
  // Los mensajes propios de la base (raise exception en los SQL) ya están en español
  if (/[áéíóúñ¿¡]|^(Para|Primero|Una subtarea|Solo|Esa dependencia|No hay|Hay )/.test(mensaje)) return mensaje;
  return TRADUCCIONES.find(([patron]) => patron.test(mensaje))?.[1] ?? 'Algo salió mal y no se guardó. Intenta otra vez; si sigue, avisa al administrador.';
}
