// Mensajes de aprendizaje del hijo en el modo difícil (docs/modo-dificil.md, sección 4).
// Textos exactos con tildes tal cual el documento de diseño.

export type LearnId = 'route' | 'hide' | 'return' | 'dig' | 'high' | 'decoy' | 'camp';

export const LEARN_TEXTS: Record<LearnId, string> = {
  route: 'Aprendió tu ruta',
  hide: 'Aprendió tu escondite',
  return: 'Aprendió a qué hora vuelves',
  dig: 'Aprendió dónde cavas',
  high: 'Aprendió a esperar abajo',
  decoy: 'Ya no cree en el ladrido',
  camp: 'Aprendió que te encierras',
};
