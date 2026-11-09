import { levelsOfRegion } from '../src/content/levels';
import { CONSTANTS } from '../src/core/constants';
import { balanceIssues, measureLevel } from './balance';
import { playMission } from './reference-pilot';

/** Development aid: how the reference pilot fares on Region II with generous resources (spec 18.10). */
const RUNS = Number(process.argv[2] ?? 1);
for (const level of levelsOfRegion(2)) {
  const roomy = {
    ...level,
    fuel: level.fuel * 3,
    battery: level.battery * 3,
    laser: level.laser * 3,
    parTime: 10000,
  };
  const result = playMission(roomy, { orbitSeed: 37 });
  const used = (resource: number, leftPercent: number) => (resource * (100 - leftPercent)) / 100;
  const { state } = result;
  const measured = measureLevel(level, RUNS);
  console.log(
    [
      level.id,
      level.slug,
      state.phase,
      state.failure ?? '',
      `hp ${state.hp}`,
      `fuel ${used(roomy.fuel, result.fuelLeftPercent).toFixed(1)}`,
      `battery ${used(roomy.battery, result.lowestBatteryPercent).toFixed(0)}`,
      `laser ${(roomy.laser - state.laser).toFixed(1)}`,
      `time ${result.seconds.toFixed(0)}`,
      `aliens ${state.aliens.filter((alien) => !alien.alive).length}/${state.aliens.length}`,
      `now: ${balanceIssues(measured, level, CONSTANTS).join('; ') || 'ok'}`,
    ].join(' | '),
  );
}
