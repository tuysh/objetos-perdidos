// Todas las cartas del mazo por id (el mismo de Config.CARDS). cycle/Deck las busca aquí.
// Carta nueva: su archivo en esta carpeta, su línea en Config.CARDS, sus números en Config.EVENT
// y sus textos en story/EventCopy; luego agrégala abajo.

import { AlcantarillaEvent } from './Alcantarilla';
import { BatidaEvent } from './Batida';
import { CarteroEvent } from './Cartero';
import { CuerpoEvent } from './Cuerpo';
import type { DeckEvent } from './DeckEvent';
import { DiaSinFinEvent } from './DiaSinFin';
import { EcoPerdidoEvent } from './EcoPerdido';
import { EstaticaEvent } from './Estatica';
import { HabitacionEvent } from './Habitacion';
import { LlamadaEvent } from './Llamada';
import { LluviaEvent } from './Lluvia';
import { LugarVerdeEvent } from './LugarVerde';
import { MadrugaEvent } from './Madruga';
import { MesaTresEvent } from './MesaTres';
import { NidoEvent } from './Nido';
import { OculistaEvent } from './Oculista';
import { PagoEvent } from './Pago';
import { PalaEvent } from './Pala';
import { PasilloEvent } from './Pasillo';
import { PiscinaEvent } from './Piscina';
import { RoboEvent } from './Robo';
import { SeBuscaEvent } from './SeBusca';
import { TelevisoresEvent } from './Televisores';
import { TranquiloEvent } from './Tranquilo';
import { VigiliaEvent } from './Vigilia';
import { VisitanteEvent } from './Visitante';

export const DECK_EVENTS: Record<string, DeckEvent> = {
  // 6.1 juego y sistemas existentes
  Tranquilo: TranquiloEvent,
  Lluvia: LluviaEvent,
  Pago: PagoEvent,
  Habitacion: HabitacionEvent,
  Alcantarilla: AlcantarillaEvent,
  Cartero: CarteroEvent,
  Oculista: OculistaEvent,
  Visitante: VisitanteEvent,
  Pasillo: PasilloEvent,
  Estatica: EstaticaEvent,
  LugarVerde: LugarVerdeEvent,
  EcoPerdido: EcoPerdidoEvent,
  Nido: NidoEvent,
  Robo: RoboEvent,
  Madruga: MadrugaEvent,
  // 6.2 historia (Paco)
  SeBusca: SeBuscaEvent,
  Televisores: TelevisoresEvent,
  MesaTres: MesaTresEvent,
  Llamada: LlamadaEvent,
  Batida: BatidaEvent,
  Piscina: PiscinaEvent,
  Vigilia: VigiliaEvent,
  Pala: PalaEvent,
  DiaSinFin: DiaSinFinEvent,
  Cuerpo: CuerpoEvent,
};
