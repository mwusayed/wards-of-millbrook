// The Weight of Rain: test helpers. Import this FIRST in a lowglass test: it turns the development switch on before the quest
// list is put together (story.ts registers the chapter only when the switch is on).
import { LOWGLASS } from '../src/sim/lowglass/switch';
LOWGLASS.enabled = true;
