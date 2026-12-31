import type { Versions } from '../../src/online/protocol';
import { PROTOCOL_VERSION, RULESET_VERSION, SIMULATION_VERSION, dataVersion } from '../../src/online/rules';

export const versions = (): Versions => ({ protocol: PROTOCOL_VERSION, simulation: SIMULATION_VERSION, ruleset: RULESET_VERSION, data: dataVersion() });
