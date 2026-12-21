// NPCs em guerra decidem convocar, defender ou atacar antes de os exércitos marcharem (motor/npc.mjs).
import { estrategia } from '../npc.mjs';
export default function fase(c) { estrategia(c); }
