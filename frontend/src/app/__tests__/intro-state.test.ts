// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { INTRO_PARAGRAPH_COUNT } from '../../content/intro';
import { INITIAL_INTRO, introReducer } from '../intro-state';

const story = introReducer(INITIAL_INTRO, { type: 'begin' });
const last = { ...story, paragraph: INTRO_PARAGRAPH_COUNT - 1 };

describe('T-INTRO: the intro controller', () => {
  it('starts on the start screen', () => {
    expect(INITIAL_INTRO).toEqual({ started: false, paragraph: 0, exiting: false, muted: false });
  });

  it('starts the story on the first paragraph', () => {
    expect(story).toMatchObject({ started: true, paragraph: 0, exiting: false });
  });

  it('advances one paragraph at a time', () => {
    expect(introReducer(story, { type: 'advance' }).paragraph).toBe(1);
  });

  it('starts the exit after the last paragraph', () => {
    const next = introReducer(last, { type: 'advance' });
    expect(next.exiting).toBe(true);
    expect(next.paragraph).toBe(INTRO_PARAGRAPH_COUNT - 1);
  });

  it('skips from the start screen and from the story', () => {
    expect(introReducer(INITIAL_INTRO, { type: 'skip' }).exiting).toBe(true);
    expect(introReducer(story, { type: 'skip' }).exiting).toBe(true);
  });

  it('does not advance on the start screen or during the exit', () => {
    expect(introReducer(INITIAL_INTRO, { type: 'advance' })).toBe(INITIAL_INTRO);
    const exiting = introReducer(story, { type: 'skip' });
    expect(introReducer(exiting, { type: 'advance' })).toBe(exiting);
  });

  it('does not begin twice, or once the exit has started', () => {
    const later = introReducer(story, { type: 'advance' });
    expect(introReducer(later, { type: 'begin' })).toBe(later);
    const exiting = introReducer(INITIAL_INTRO, { type: 'skip' });
    expect(introReducer(exiting, { type: 'begin' })).toBe(exiting);
  });

  it('mutes and unmutes without touching the story', () => {
    const muted = introReducer(story, { type: 'toggleMute' });
    expect(muted).toEqual({ ...story, muted: true });
    expect(introReducer(muted, { type: 'toggleMute' })).toEqual(story);
  });
});
