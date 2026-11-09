import { levelsOfRegion } from '../src/content/levels';
import { CONSTANTS } from '../src/core/constants';
import { balanceIssues, measureLevel } from './balance';
import { playMission } from './reference-pilot';

/** Development aid: how the reference pilot fares on Region II with generous fuel (spec 18.10). */
const RUNS = Number(process.argv[2] ?? 1);
for (const level of levelsOfRegion(2)) {
  const roomy = { ...level, fuel: level.fuel * 3, battery: level.battery * 3, parTime: 10000 };
  const result = playMission(roomy, { orbitSeed: 37 });
  const used = (roomy.fuel * (100 - result.fuelLeftPercent)) / 100;
  const measured = measureLevel(level, RUNS);
  console.log(
    [
      level.id,
      level.slug,
      result.state.phase,
      `used ${used.toFixed(1)}`,
      `time ${result.seconds.toFixed(0)}`,
      `battery used ${((roomy.battery * (100 - result.lowestBatteryPercent)) / 100).toFixed(0)}`,
      `now: ${balanceIssues(measured, level, CONSTANTS).join('; ') || 'ok'}`,
    ].join(' | '),
  );
}
