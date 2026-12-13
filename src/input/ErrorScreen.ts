/*
 * The error screen: a card over the whole game when something is wrong with the controllers
 * (see controllerWatch.ts for when). Big, for the players: what doesn't work and that someone
 * from Boektopia is coming. No steps, so the kids don't think they have to fix it themselves.
 * Small at the bottom, for the staff: the code (what to do per code is in README.md).
 * HTML outside Phaser, like ControllerUI.
 */

import { UI_ATTRIBUTE } from './ControllerUI';
import { TEXTS } from '../shared/texts';

export interface Problem {
  /** Same key = same problem (the screen is not rebuilt). */
  key: string;
  /** Short code for the staff and the Kaboeko team (e.g. KB-01). */
  code: string;
  /** What doesn't work, for the players (e.g. "De controller van speler 1 werkt niet."). */
  what: string;
  /** A small button at the bottom, for the staff (e.g. "Controllers verbinden"). */
  action?: { label: string; run: () => void };
}

const ICONS = {
  // An open book, for the players.
  book: `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M24 13c-4-3-10-4-17-3v26c7-1 13 0 17 3 4-3 10-4 17-3V10c-7-1-13 0-17 3z"/><path d="M24 13v26"/></svg>`,
  check: `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M12 25l8 8 16-17"/></svg>`,
};

const RED = '#D23636';
const GREEN = '#3E9B4F';

const STYLE = `
  .kb-error {
    position: fixed; inset: 0; z-index: 50;
    display: flex; align-items: center; justify-content: center; box-sizing: border-box;
    padding: 3vmin; background: rgba(24, 14, 8, 0.74); backdrop-filter: blur(6px);
    opacity: 0; pointer-events: none; transition: opacity 0.35s ease;
    cursor: default;
  }
  .kb-error.show { opacity: 1; pointer-events: auto; }
  .kb-error-card {
    box-sizing: border-box; width: min(1000px, 100%); max-height: 100%; overflow: auto;
    padding: clamp(22px, 4.5vmin, 52px);
    background: #FFF8EC; color: #2B2118; border: 6px solid #fff; border-radius: 30px;
    box-shadow: 0 14px 50px rgba(0, 0, 0, 0.4);
    font: 400 clamp(16px, 2.3vmin, 25px)/1.45 Andika, system-ui, sans-serif;
    transform: translateY(16px) scale(0.98); transition: transform 0.35s cubic-bezier(.2, 1.4, .4, 1);
  }
  .kb-error.show .kb-error-card { transform: none; }
  .kb-error-head { display: flex; gap: clamp(14px, 2.5vmin, 28px); align-items: center; }
  .kb-error-icon {
    flex: none; width: clamp(64px, 10vmin, 112px); aspect-ratio: 1; border-radius: 50%;
    display: grid; place-items: center; color: #fff; background: ${RED};
    box-shadow: 0 0 0 6px #fff, 0 4px 14px rgba(0, 0, 0, 0.2);
  }
  .kb-error-icon svg { width: 58%; height: 58%; }
  .kb-error h1 {
    margin: 0; font: 700 clamp(28px, 5vmin, 56px)/1.1 Oswald, sans-serif; color: ${RED};
  }
  .kb-error-lead { margin: 0.35em 0 0; font-size: 1.05em; }
  .kb-error-action {
    padding: 0.5em 1.1em; border: 0; border-radius: 999px;
    font: 600 1em/1 Oswald, sans-serif; letter-spacing: 0.02em; color: #fff; background: ${RED};
    box-shadow: 0 4px 0 #9E2424; cursor: pointer;
  }
  .kb-error-action:active { transform: translateY(3px); box-shadow: 0 1px 0 #9E2424; }
  .kb-error-foot {
    display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.5em 1.5em; align-items: center;
    margin-top: clamp(20px, 3.5vmin, 40px); padding-top: clamp(12px, 2vmin, 20px);
    border-top: 2px dashed rgba(43, 33, 24, 0.18); font-size: 0.8em; color: rgba(43, 33, 24, 0.7);
  }
  .kb-error-live { display: flex; align-items: center; gap: 0.6em; }
  .kb-error-live::before {
    content: ''; width: 0.7em; height: 0.7em; border-radius: 50%; background: #E8A33B;
    animation: kb-error-pulse 1.4s ease-in-out infinite;
  }
  @keyframes kb-error-pulse { 50% { opacity: 0.25; transform: scale(0.7); } }
  .kb-error-code { font: 600 1em/1 Oswald, sans-serif; letter-spacing: 0.04em; }
  .kb-error-dev { width: 100%; font-size: 0.85em; opacity: 0.6; }
  .kb-error.solved .kb-error-icon { background: ${GREEN}; }
  .kb-error.solved h1 { color: ${GREEN}; }
  .kb-error.solved .kb-error-foot { display: none; }
`;

export class ErrorScreen {
  private readonly root: HTMLDivElement;
  private readonly card: HTMLDivElement;
  private shownKey?: string;
  private hideTimer?: number;

  constructor() {
    const style = document.createElement('style');
    style.textContent = STYLE;
    document.head.appendChild(style);

    this.root = document.createElement('div');
    this.root.className = 'kb-error';
    // Clicks on it are never game clicks.
    this.root.setAttribute(UI_ATTRIBUTE, '');
    this.root.setAttribute('role', 'alertdialog');
    this.card = document.createElement('div');
    this.card.className = 'kb-error-card';
    this.root.append(this.card);
    document.body.append(this.root);
  }

  get visible(): boolean {
    return this.shownKey !== undefined;
  }

  show(problem: Problem) {
    window.clearTimeout(this.hideTimer);
    this.root.classList.remove('solved');
    if (this.shownKey === problem.key && this.root.classList.contains('show')) return;
    this.shownKey = problem.key;

    this.card.innerHTML = `
      <div class="kb-error-head">
        <div class="kb-error-icon">${ICONS.book}</div>
        <div>
          <h1></h1>
          <p class="kb-error-lead"></p>
        </div>
      </div>
      <div class="kb-error-foot">
        <span class="kb-error-live">${TEXTS.errorScreen.searching}</span>
        <span>${TEXTS.errorScreen.giveCode} <span class="kb-error-code">${problem.code}</span></span>
        <span class="kb-error-dev">${TEXTS.errorScreen.testWithout}</span>
      </div>`;
    this.card.querySelector('h1')!.textContent = TEXTS.errorScreen.playerTitle;
    this.card.querySelector('.kb-error-lead')!.textContent = `${problem.what} ${TEXTS.errorScreen.staffComing}`;
    if (problem.action) {
      const button = document.createElement('button');
      button.className = 'kb-error-action';
      button.textContent = problem.action.label;
      button.addEventListener('click', problem.action.run);
      this.card.querySelector('.kb-error-dev')!.before(button);
    }
    this.root.classList.add('show');
  }

  /** "Alles werkt weer!" for a moment, then gone. */
  solved(then: () => void) {
    if (!this.visible) return;
    this.shownKey = undefined;
    this.root.classList.add('solved');
    this.card.querySelector('.kb-error-icon')!.innerHTML = ICONS.check;
    this.card.querySelector('h1')!.textContent = TEXTS.errorScreen.solvedTitle;
    this.card.querySelector('.kb-error-lead')!.textContent = TEXTS.errorScreen.solvedLead;
    this.hideTimer = window.setTimeout(() => {
      this.root.classList.remove('show');
      then();
    }, 1500);
  }

  /** Gone at once (Esc). */
  hide() {
    window.clearTimeout(this.hideTimer);
    this.shownKey = undefined;
    this.root.classList.remove('show');
  }
}
