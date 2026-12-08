// Email sign-in sheet: a small HTML form over the canvas (the canvas cannot take typing on
// phones). Email, password, then 로그인 / 회원가입 / 비밀번호 재설정. When the screen is
// turned sideways (portrait phone, screen.rotated) the sheet turns with the canvas.
import { PAL } from '../art/palette.js';

const CSS = `
.cm-sheet{position:fixed;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;background:${PAL.scrim};font-family:Galmuri11,monospace}
.cm-card{width:300px;max-width:86vmax;padding:18px 18px 14px;background:${PAL.panel};color:${PAL.ink};border:1px solid ${PAL.line};box-sizing:border-box}
.cm-card ::selection{background:${PAL.amber};color:${PAL.onAccent}}
.cm-card h2{margin:0 0 12px;font-size:12px;font-weight:bold}
.cm-card label{display:block;font-size:10px;color:${PAL.inkDim};margin:8px 0 4px}
.cm-card input{width:100%;min-height:40px;box-sizing:border-box;padding:8px;font:12px Galmuri11,monospace;background:${PAL.void};color:inherit;caret-color:${PAL.amber};border:1px solid ${PAL.lineHi};border-radius:0;outline:2px solid transparent;outline-offset:-3px}
.cm-card input:hover{background:${PAL.soot}}
.cm-card input:focus-visible{outline-color:${PAL.amber}}
.cm-card input[aria-invalid="true"]{border-color:${PAL.bloodHi}}
.cm-card input::placeholder{color:${PAL.inkFaint}}
.cm-msg{min-height:14px;margin:10px 0 2px;font-size:10px;color:${PAL.inkDim}}
.cm-msg[data-tone="error"]{color:${PAL.bloodHi}}
.cm-msg[data-tone="ok"]{color:${PAL.amber}}
.cm-row{display:flex;gap:8px;margin-top:8px}
.cm-row button{flex:1;min-height:40px;padding:8px 4px;font:12px Galmuri11,monospace;background:transparent;color:inherit;border:1px solid ${PAL.line};cursor:pointer;transition:background-color .18s ease-out,transform .12s ease-out}
.cm-row button:hover{background:${PAL.panelHi}}
.cm-row button:active{transform:translateY(1px)}
.cm-row button.cm-main{background:${PAL.amber};color:${PAL.onAccent};border-color:transparent;font-weight:bold}
.cm-row button.cm-main:hover{background:${PAL.amberHi}}
.cm-row button.cm-main:active{background:${PAL.amberLo}}
.cm-card button:focus-visible{outline:2px solid ${PAL.amber};outline-offset:2px}
.cm-card button:disabled{opacity:.55;cursor:not-allowed;transform:none}
.cm-link{background:none;border:0;color:${PAL.inkFaint};font:10px Galmuri9,monospace;margin-top:10px;padding:8px 0;cursor:pointer;text-decoration:underline}
@media (prefers-reduced-motion: reduce){.cm-row button{transition:none}.cm-row button:active{transform:none}}
`;

/**
 * Opens the email sheet. Resolves when it closes.
 * @param {{auth:object, rotated?:boolean, notify?:(msg:string)=>void, doc?:Document}} opt
 */
export function openEmailSheet({ auth, rotated = false, notify, doc = document }) {
  return new Promise((resolve) => {
    if (!doc.getElementById('cm-sheet-css')) {
      const st = doc.createElement('style');
      st.id = 'cm-sheet-css';
      st.textContent = CSS;
      doc.head.appendChild(st);
    }
    const root = doc.createElement('div');
    root.className = 'cm-sheet';
    root.innerHTML = `
      <form class="cm-card" novalidate${rotated ? ' style="transform:rotate(90deg)"' : ''}>
        <h2>이메일로 로그인</h2>
        <label for="cm-email">이메일</label>
        <input id="cm-email" type="email" autocomplete="email" inputmode="email" spellcheck="false">
        <label for="cm-pass">비밀번호</label>
        <input id="cm-pass" type="password" autocomplete="current-password" minlength="6">
        <div class="cm-msg" id="cm-msg" role="status"></div>
        <div class="cm-row">
          <button type="submit" class="cm-main" data-act="in">로그인</button>
          <button type="button" data-act="up">회원가입</button>
        </div>
        <div class="cm-row"><button type="button" data-act="close">닫기</button></div>
        <button type="button" class="cm-link" data-act="reset">비밀번호를 잊었어요</button>
      </form>`;
    doc.body.appendChild(root);
    const form = root.querySelector('form');
    const email = root.querySelector('#cm-email');
    const pass = root.querySelector('#cm-pass');
    const msg = root.querySelector('.cm-msg');
    const buttons = [...root.querySelectorAll('button')];
    email.focus();

    const close = (ok) => { root.remove(); doc.removeEventListener('keydown', onKey, true); resolve(ok); };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(false); } };
    doc.addEventListener('keydown', onKey, true);
    root.addEventListener('pointerdown', (e) => { if (e.target === root) close(false); });
    // keys typed into the form stay out of the game's own key handling
    form.addEventListener('keydown', (e) => e.stopPropagation());

    /** The status line: progress quietly, an error in red with the fields marked (never colour alone: the words say what broke). */
    const say = (text, tone = '', bad = false) => {
      msg.textContent = text;
      if (tone) msg.dataset.tone = tone; else delete msg.dataset.tone;
      for (const f of [email, pass]) { if (bad) f.setAttribute('aria-invalid', 'true'); else f.removeAttribute('aria-invalid'); }
    };
    for (const f of [email, pass]) f.setAttribute('aria-describedby', 'cm-msg');
    const busy = (on) => buttons.forEach((b) => { b.disabled = on; });
    const run = async (act) => {
      if (act === 'close') return close(false);
      busy(true);
      say(act === 'reset' ? '메일을 보내는 중…' : '잠시만요…');
      let ok;
      if (act === 'reset') {
        ok = await auth.resetPassword(email.value);
        say(ok ? '비밀번호 재설정 메일을 보냈어요' : auth.message, ok ? 'ok' : 'error', !ok);
        busy(false);
        return;
      }
      ok = act === 'up' ? await auth.signUpEmail(email.value, pass.value) : await auth.signInEmail(email.value, pass.value);
      busy(false);
      if (ok) { close(true); return; }
      say(auth.message, 'error', true);
      if (notify && !root.isConnected) notify(auth.message);
    };
    form.addEventListener('submit', (e) => { e.preventDefault(); run('in'); });
    buttons.forEach((b) => { if (b.dataset.act !== 'in') b.addEventListener('click', () => run(b.dataset.act)); });
  });
}
