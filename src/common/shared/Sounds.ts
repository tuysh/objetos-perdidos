// IDs de los archivos de audio (docs/direccion-arte.md, sección 7). Sube assets/audio/<nombre>.ogg
// a Roblox y pega aquí su número (o "rbxassetid://<número>"). Vacío = sus sonidos no suenan.
// Las regiones se generan en SoundAtlas.ts y PaisajeAtlas.ts.
export const SoundFileIds: Record<string, string> = {
  paisaje: '', // assets/audio/paisaje.ogg. Se usan los efectos publicados hasta que cargue.
  // atlas de sonidos hechos por tools/gen_audio.py
  interfaz: '115568495826129',
  voces: '74928427001148',
  mundo: '98761405650441',
  criatura: '97998969991814',
  ambiente: '134240780409057', // los dos de antes los moderó Roblox: sube el nuevo (ya sin ruido)
  lejanos: '84934925013288',
  musica: '130373414931524',
  mus_campo: '98171047484389', // la Gymnopédie en caja de música
  // música descargada, una pieza por archivo (créditos en assets/audio/README.md)
  mus_gnossienne: '137231566022646',
  mus_nocturne: '82771005551455',
  mus_musicbox: '116458296477420',
  mus_waltz: '139900229281274',
  mus_cradle: '72188482070583',
};
