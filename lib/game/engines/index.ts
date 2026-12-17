/** Sổ đăng ký 4 game engine V2 (dùng chung client/server). */
import { circuitEngine } from './circuit';
import { gridEngine } from './grid';
import { lightsEngine } from './lights';
import { nonogramEngine } from './nonogram';
import type { Engine, EngineId } from './types';

export type { CircuitPublic } from './circuit';
export type { GridPublic, GridRelation, GridVariant } from './grid';
export type { LightsPublic, LightsVariant } from './lights';
export type { NonogramPublic } from './nonogram';
export type { ChallengeSpec, CheckResult, Engine, EngineId, GeneratedChallenge } from './types';
export { stateInDomain } from './types';

// `any`: mỗi engine có kiểu publicData riêng; registry tra cứu động theo EngineId nên không biểu diễn được bằng một
// kiểu chung. publicData luôn được kiểm tra bằng engine.isPublicData() trước khi dùng (thu hẹp kiểu ở nơi gọi).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const ENGINES: Record<EngineId, Engine<any>> = {
  circuit: circuitEngine,
  lights: lightsEngine,
  grid: gridEngine,
  nonogram: nonogramEngine,
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- xem chú thích ở ENGINES
export function getEngine(id: EngineId): Engine<any> {
  return ENGINES[id];
}
