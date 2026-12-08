/*
 * The error screen: a card over the whole game when something is wrong with the controllers
 * (see controllerWatch.ts for when). On top, big, a message for the players: something went
 * wrong and someone from Boektopia is coming. Below, smaller, for that person: what is wrong
 * and, step by step, how to fix it. HTML outside Phaser, like ControllerUI.
 */

/** What the players read, whatever the problem is. */
const PLAYER_TITLE = 'Sorry, beste lezertjes!';
const PLAYER_LEAD = 'Er is iets misgelopen. Een medewerker van Boektopia komt er zo dadelijk aan.';

import { UI_ATTRIBUTE } from './ControllerUI';

export interface Problem {
  /** Same key = same problem (the screen is not rebuilt). */
  key: string;
  /** Short code to tell the Kaboeko team (e.g. KB-01). */
  code: string;
  icon: keyof typeof ICONS;
  title: string;
  lead: string;
  steps: string[];
  /** A button under the steps (e.g. "Controllers verbinden"). */
  action?: { label: string; run: () => void };
}

const ICONS = {
  // A USB plug with its cable.
  usb: `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
    <rect x="14" y="6" width="20" height="16" rx="3"/><path d="M20 6v-2M28 6v-2"/>
    <path d="M18 22v6a6 6 0 0 0 12 0v-6"/><path d="M24 34v10"/></svg>`,
  // A controller on a cable.
  controller: `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
    <rect x="16" y="4" width="16" height="26" rx="8"/><circle cx="24" cy="13" r="3"/>
    <path d="M24 30v4c0 5-8 4-8 9"/><path d="M33 38l7 7M40 38l-7 7"/></svg>`,
  // A button pressed down.
  button: `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
    <ellipse cx="24" cy="32" rx="16" ry="7"/><path d="M14 30v-6a10 4 0 0 1 20 0v6"/><path d="M24 4v10M18 9l6 6 6-6"/></svg>`,
  // A browser window.
  browser: `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
    <rect x="5" y="8" width="38" height="32" rx="4"/><path d="M5 17h38"/><circle cx="11" cy="12.5" r="0.5"/><circle cx="16" cy="12.5" r="0.5"/>
    <path d="M19 26l10 8M29 26l-10 8"/></svg>`,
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
  .kb-error ol { list-style: none; counter-reset: step; margin: clamp(18px, 3.5vmin, 38px) 0 0; padding: 0; display: grid; gap: 0.75em; }
  .kb-error li {
    counter-increment: step; position: relative; padding: 0.15em 0 0 2.6em; min-height: 1.9em;
  }
  .kb-error li::before {
    content: counter(step); position: absolute; left: 0; top: 0;
    width: 1.85em; height: 1.85em; border-radius: 50%; display: grid; place-items: center;
    font: 700 1em/1 Oswald, sans-serif; color: #2B2118; background: #EAD323; box-shadow: 0 0 0 3px #fff;
  }
  .kb-error li b { font-weight: 700; }
  .kb-error-action {
    margin: clamp(18px, 3vmin, 32px) 0 0 2.6em; padding: 0.55em 1.3em; border: 0; border-radius: 999px;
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
  .kb-error.solved .kb-error-staff { display: none; }
  /* The part for the person from Boektopia: smaller, under a dashed line. */
  .kb-error-staff {
    margin-top: clamp(20px, 3.5vmin, 40px); padding-top: clamp(14px, 2.5vmin, 26px);
    border-top: 2px dashed rgba(43, 33, 24, 0.25); font-size: 0.82em;
  }
  .kb-error-staff-label {
    margin: 0 0 0.6em; font: 600 0.85em/1 Oswald, sans-serif; letter-spacing: 0.08em;
    text-transform: uppercase; color: rgba(43, 33, 24, 0.6);
  }
  .kb-error-staff-head { display: flex; gap: 0.8em; align-items: center; }
  .kb-error-staff-icon {
    flex: none; width: 2.6em; aspect-ratio: 1; border-radius: 50%;
    display: grid; place-items: center; color: #fff; background: ${RED};
  }
  .kb-error-staff-icon svg { width: 58%; height: 58%; }
  .kb-error h2 { margin: 0; font: 700 1.35em/1.15 Oswald, sans-serif; color: ${RED}; }
  .kb-error-staff-lead { margin: 0.2em 0 0; }
  .kb-error-staff ol { margin-top: 1em; }
  .kb-error-staff .kb-error-foot { margin-top: 1.2em; }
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
      <section class="kb-error-staff">
        <p class="kb-error-staff-label">Voor de medewerker</p>
        <div class="kb-error-staff-head">
          <div class="kb-error-staff-icon">${ICONS[problem.icon]}</div>
          <div>
            <h2></h2>
            <p class="kb-error-staff-lead"></p>
          </div>
        </div>
        <ol>${problem.steps.map((step) => `<li>${step}</li>`).join('')}</ol>
        <div class="kb-error-foot">
          <span class="kb-error-live">Het spel blijft zoeken. Dit scherm verdwijnt vanzelf zodra alles weer werkt.</span>
          <span>Lukt het niet? Geef deze code aan het Kaboeko-team: <span class="kb-error-code">${problem.code}</span></span>
          <span class="kb-error-dev">Testen zonder controllers? Druk op Esc.</span>
        </div>
      </section>`;
    this.card.querySelector('h1')!.textContent = PLAYER_TITLE;
    this.card.querySelector('.kb-error-lead')!.textContent = PLAYER_LEAD;
    this.card.querySelector('h2')!.textContent = problem.title;
    this.card.querySelector('.kb-error-staff-lead')!.textContent = problem.lead;
    if (problem.action) {
      const button = document.createElement('button');
      button.className = 'kb-error-action';
      button.textContent = problem.action.label;
      button.addEventListener('click', problem.action.run);
      this.card.querySelector('ol')!.after(button);
    }
    this.root.classList.add('show');
  }

  /** "Alles werkt weer!" for a moment, then gone. */
  solved(then: () => void) {
    if (!this.visible) return;
    this.shownKey = undefined;
    this.root.classList.add('solved');
    this.card.querySelector('.kb-error-icon')!.innerHTML = ICONS.check;
    this.card.querySelector('h1')!.textContent = 'Alles werkt weer!';
    this.card.querySelector('.kb-error-lead')!.textContent = 'Jullie kunnen verder spelen.';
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
