import { PARTNER_HARNESSES, PartnerHarness } from '../config/harnesses';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildQuickstartCommands(harness: PartnerHarness): string {
  return [
    `git clone https://github.com/Sandeep-Hipparagi/blue-ai-valley.git`,
    `cd blue-ai-valley && npm ci && npm run verify`,
    harness.installCmd,
    harness.launchCmd,
  ].join('\n');
}

/**
 * Immersive Partner Agent Harness Footer + Glassmorphic QuickStart Modal.
 * Mounts cleanly into the bottom stack below "Explore our work" with zero layout jump,
 * and presents an accessible, keyboard-trapped prompt/CLI drawer on selection.
 */
export class HarnessPartnerOverlay {
  private readonly footerEl: HTMLDivElement;
  private readonly modalEl: HTMLDivElement;
  private readonly tabsContainer: HTMLDivElement;
  private readonly bodyContainer: HTMLDivElement;

  private activeHarness: PartnerHarness = PARTNER_HARNESSES[0];
  private isOpen = false;
  private lastTriggerEl: HTMLElement | null = null;
  private copyResetTimer: number | null = null;

  constructor() {
    this.footerEl = this.createFooterElement();
    this.modalEl = this.createModalElement();
    this.tabsContainer = this.modalEl.querySelector('.harness-modal-tabs') as HTMLDivElement;
    this.bodyContainer = this.modalEl.querySelector('.harness-modal-body') as HTMLDivElement;

    document.body.appendChild(this.modalEl);
    this.renderModalContent();

    window.addEventListener('keydown', this.handleWindowKeyDown);
  }

  public mountIntoStack(stack: HTMLElement): void {
    if (this.footerEl.parentElement !== stack) {
      stack.appendChild(this.footerEl);
    }
  }

  public open(harnessId?: string, triggerEl?: HTMLElement | null): void {
    const found = harnessId
      ? PARTNER_HARNESSES.find((h) => h.id === harnessId)
      : undefined;
    if (found) {
      this.activeHarness = found;
    }
    this.lastTriggerEl = triggerEl ?? (document.activeElement as HTMLElement | null);
    this.isOpen = true;
    document.body.dataset.harnessModalOpen = 'true';

    this.renderModalContent();
    this.modalEl.hidden = false;
    this.modalEl.classList.add('is-open');

    const closeBtn = this.modalEl.querySelector<HTMLButtonElement>('.harness-modal-close');
    closeBtn?.focus();
  }

  public close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    delete document.body.dataset.harnessModalOpen;
    this.modalEl.classList.remove('is-open');
    this.modalEl.hidden = true;

    if (this.lastTriggerEl && document.contains(this.lastTriggerEl)) {
      this.lastTriggerEl.focus();
    }
    this.lastTriggerEl = null;
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.handleWindowKeyDown);
    if (this.copyResetTimer !== null) {
      window.clearTimeout(this.copyResetTimer);
      this.copyResetTimer = null;
    }
    this.footerEl.remove();
    this.modalEl.remove();
    delete document.body.dataset.harnessModalOpen;
  }

  private createFooterElement(): HTMLDivElement {
    const footer = document.createElement('div');
    footer.id = 'harness-partner-footer';
    footer.className = 'harness-partner-footer';
    footer.setAttribute('role', 'region');
    footer.setAttribute('aria-label', 'Operate with Agent Harness');

    const label = document.createElement('span');
    label.className = 'harness-partner-label';
    label.textContent = 'OPERATE WITH HARNESS';
    footer.appendChild(label);

    const strip = document.createElement('div');
    strip.className = 'harness-partner-strip';
    strip.setAttribute('role', 'list');

    for (const harness of PARTNER_HARNESSES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'harness-partner-btn';
      btn.dataset.harnessId = harness.id;
      btn.setAttribute('role', 'listitem');
      btn.setAttribute('aria-label', `Open ${harness.name} QuickStart`);
      btn.title = `${harness.name} — QuickStart & Operate Prompt`;
      btn.innerHTML = `<span class="harness-partner-icon">${harness.iconSvg}</span><span class="harness-partner-name">${escapeHtml(harness.shortName)}</span>`;
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.open(harness.id, btn);
      });
      strip.appendChild(btn);
    }

    footer.appendChild(strip);

    const compactTrigger = document.createElement('button');
    compactTrigger.type = 'button';
    compactTrigger.className = 'harness-landscape-trigger';
    compactTrigger.setAttribute('aria-label', 'Open 9 Partner Agent Harnesses QuickStart');
    compactTrigger.textContent = `Harnesses (${PARTNER_HARNESSES.length}) ↗`;
    compactTrigger.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.open(PARTNER_HARNESSES[0].id, compactTrigger);
    });
    footer.appendChild(compactTrigger);

    return footer;
  }

  private createModalElement(): HTMLDivElement {
    const wrapper = document.createElement('div');
    wrapper.id = 'harness-quickstart-modal';
    wrapper.className = 'harness-modal-backdrop';
    wrapper.hidden = true;

    wrapper.innerHTML = `
      <div class="harness-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="harness-modal-title">
        <div class="harness-modal-header">
          <div class="harness-modal-heading-group">
            <span class="harness-modal-kicker">AGENT HARNESS QUICKSTART</span>
            <h2 id="harness-modal-title" class="harness-modal-title">Operate BluePatterns AI Valley</h2>
          </div>
          <button type="button" class="harness-modal-close" aria-label="Close QuickStart modal">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18"/>
            </svg>
          </button>
        </div>
        <div class="harness-modal-tabs" role="tablist" aria-label="Select partner agent harness"></div>
        <div class="harness-modal-body"></div>
      </div>
    `;

    wrapper.addEventListener('click', (e) => {
      if (e.target === wrapper) {
        this.close();
      }
    });
    wrapper.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
    wrapper.addEventListener('touchmove', (e) => e.stopPropagation(), { passive: true });

    const closeBtn = wrapper.querySelector<HTMLButtonElement>('.harness-modal-close');
    closeBtn?.addEventListener('click', () => this.close());

    return wrapper;
  }

  private renderModalContent(): void {
    const h = this.activeHarness;

    this.tabsContainer.innerHTML = PARTNER_HARNESSES.map((item) => {
      const selected = item.id === h.id;
      return `<button type="button" role="tab" aria-selected="${selected ? 'true' : 'false'}" class="harness-modal-tab${selected ? ' is-active' : ''}" data-harness-tab="${escapeHtml(item.id)}"><span class="harness-tab-icon">${item.iconSvg}</span><span>${escapeHtml(item.shortName)}</span></button>`;
    }).join('');

    this.tabsContainer.querySelectorAll<HTMLButtonElement>('[data-harness-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        const next = PARTNER_HARNESSES.find((p) => p.id === tab.dataset.harnessTab);
        if (next) {
          this.activeHarness = next;
          this.renderModalContent();
        }
      });
    });

    const commands = buildQuickstartCommands(h);

    this.bodyContainer.innerHTML = `
      <div class="harness-detail-head">
        <div class="harness-detail-identity">
          <span class="harness-detail-logo">${h.iconSvg}</span>
          <div>
            <div class="harness-detail-name">${escapeHtml(h.name)}</div>
            <div class="harness-detail-tagline">${escapeHtml(h.tagline)}</div>
          </div>
        </div>
        <div class="harness-detail-links">
          <a class="harness-ext-link" href="${escapeHtml(h.officialUrl)}" target="_blank" rel="noopener noreferrer">Website &amp; Docs ↗</a>
          <a class="harness-ext-link" href="${escapeHtml(h.repoUrl)}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
        </div>
      </div>

      <div class="harness-code-section">
        <div class="harness-section-bar">
          <span class="harness-section-title">QuickStart Commands (Clone · Verify · Launch)</span>
          <button type="button" class="harness-copy-btn" data-copy-kind="commands">Copy Commands</button>
        </div>
        <pre class="harness-code-block"><code>${escapeHtml(commands)}</code></pre>
      </div>

      <div class="harness-code-section">
        <div class="harness-section-bar">
          <span class="harness-section-title">Design Architecture &amp; Operate Prompt</span>
          <button type="button" class="harness-copy-btn is-primary" data-copy-kind="prompt">Copy Prompt to Paste in ${escapeHtml(h.shortName)}</button>
        </div>
        <pre class="harness-code-block harness-prompt-block"><code>${escapeHtml(h.operatePrompt)}</code></pre>
      </div>
    `;

    const cmdBtn = this.bodyContainer.querySelector<HTMLButtonElement>('[data-copy-kind="commands"]');
    cmdBtn?.addEventListener('click', () => {
      void this.copyText(commands, cmdBtn, 'Copy Commands');
    });

    const promptBtn = this.bodyContainer.querySelector<HTMLButtonElement>('[data-copy-kind="prompt"]');
    const promptDefaultLabel = `Copy Prompt to Paste in ${h.shortName}`;
    promptBtn?.addEventListener('click', () => {
      void this.copyText(h.operatePrompt, promptBtn, promptDefaultLabel);
    });
  }

  private async copyText(text: string, button: HTMLButtonElement, defaultLabel: string): Promise<void> {
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      }
      ta.remove();
    }

    button.textContent = copied ? 'Copied!' : 'Copy failed';
    button.classList.toggle('is-copied', copied);
    if (this.copyResetTimer !== null) {
      window.clearTimeout(this.copyResetTimer);
    }
    this.copyResetTimer = window.setTimeout(() => {
      button.textContent = defaultLabel;
      button.classList.remove('is-copied');
    }, 1800);
  }

  private handleWindowKeyDown = (e: KeyboardEvent): void => {
    if (!this.isOpen) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      this.close();
      return;
    }

    if (e.key === 'Tab') {
      const focusables = Array.from(
        this.modalEl.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
        )
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };
}
