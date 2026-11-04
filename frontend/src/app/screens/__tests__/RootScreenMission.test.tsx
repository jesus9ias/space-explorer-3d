import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderWithI18n } from '../../../../features/support/render-with-i18n';
import { RootScreen, type MissionComponent } from '../RootScreen';

const FakeMission: MissionComponent = ({ onExit }) => (
  <button type="button" onClick={onExit}>
    leave mission
  </button>
);

describe('RootScreen: mission', () => {
  it('opens the mission from Launch and comes back on exit', async () => {
    const user = userEvent.setup();
    renderWithI18n(<RootScreen webgl2 Mission={FakeMission} />);

    await user.click(screen.getByRole('button', { name: 'Launch' }));
    expect(screen.queryByRole('heading', { name: 'Space Explorer 3D' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'leave mission' }));
    expect(screen.getByRole('heading', { name: 'Space Explorer 3D' })).toBeInTheDocument();
  });

  it('starts directly in the mission when asked to', () => {
    renderWithI18n(<RootScreen webgl2 Mission={FakeMission} startInMission />);
    expect(screen.getByRole('button', { name: 'leave mission' })).toBeInTheDocument();
  });
});
