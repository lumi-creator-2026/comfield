import { formules, options } from '../data/offres.js';
import { euros } from '../data/format.js';
import { scrollToTarget } from './scroll.js';
import { $, $$, reducedMotion } from './env.js';
import { odometer } from './editorial.js';
import { state } from './state.js';

/**
 * Formulaire de demande de site :
 *  - validation en direct, messages clairs en français
 *  - estimation de prix calculée depuis src/data/offres.js
 *  - envoi réel via Web3Forms (clé dans .env → VITE_WEB3FORMS_KEY)
 *  - champ piège invisible contre les robots
 */
const WEB3FORMS_KEY = import.meta.env.VITE_WEB3FORMS_KEY;
const ENDPOINT = 'https://api.web3forms.com/submit';

const messages = {
  nom: {
    valueMissing: 'Indiquez votre nom et prénom.',
    tooShort: 'Votre nom semble un peu court.',
  },
  email: {
    valueMissing: 'Indiquez votre adresse e-mail pour que je puisse vous répondre.',
    typeMismatch: 'Cette adresse e-mail ne semble pas valide (ex. : prenom@domaine.be).',
  },
  telephone: { pattern: 'Ce numéro ne semble pas valide (ex. : 0470 12 34 56 ou +32 470 12 34 56).' },
  type_projet: { valueMissing: 'Choisissez le type de projet (ou « Je ne sais pas encore »).' },
  formule: { valueMissing: 'Choisissez une formule (ou « À définir ensemble »).' },
  message: {
    valueMissing: 'Décrivez votre projet en quelques mots.',
    tooShort: 'Encore quelques mots ? (20 caractères minimum)',
  },
  site_inspiration: { typeMismatch: 'Indiquez une adresse complète, qui commence par https://' },
};

function validate(field) {
  const el = field.querySelector('input, select, textarea');
  if (!el || !el.name) return true;
  const err = field.querySelector('.field__error');
  let msg = '';

  // e-mail : la validation native accepte « a@b », on exige un domaine avec un point
  if (el.name === 'email' && el.value && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(el.value.trim())) {
    msg = messages.email.typeMismatch;
  } else if (el.name === 'telephone' && el.value.trim()) {
    const digits = el.value.replace(/[\s./()-]/g, '');
    if (!/^(\+|00)?\d{8,15}$/.test(digits)) msg = messages.telephone.pattern;
  } else if (el.name === 'site_inspiration' && el.value.trim() && !/^https?:\/\/\S+\.\S+/.test(el.value.trim())) {
    msg = messages.site_inspiration.typeMismatch;
  } else if (el.name === 'message' && el.value.trim().length > 0 && el.value.trim().length < 20) {
    msg = messages.message.tooShort;
  } else if (!el.checkValidity()) {
    const m = messages[el.name] || {};
    const v = el.validity;
    msg = (v.valueMissing && m.valueMissing) || (v.typeMismatch && m.typeMismatch) || (v.tooShort && m.tooShort) || el.validationMessage;
  }
  if (el.required && !el.value.trim() && !msg) msg = messages[el.name]?.valueMissing || 'Ce champ est requis.';

  field.classList.toggle('is-invalid', !!msg);
  field.classList.toggle('is-valid', !msg && !!el.value.trim());
  el.setAttribute('aria-invalid', msg ? 'true' : 'false');
  if (err) err.textContent = msg;
  return !msg;
}

/* ───────────── Estimation en direct ───────────── */
export function computeEstimate(formuleId, optionIds) {
  const f = formules.find((x) => x.id === formuleId);
  if (!f) return null;
  const chosen = options.filter((o) => optionIds.includes(o.id));
  const lines = [{ label: `Formule ${f.nom}`, value: f.prix, from: f.aPartirDe }];
  let unique = f.prix;
  chosen.filter((o) => o.type === 'unique').forEach((o) => {
    unique += o.montant;
    lines.push({ label: o.nom, value: o.montant });
  });
  const pct = chosen.find((o) => o.type === 'pourcent');
  if (pct) {
    const extra = Math.round((unique * pct.montant) / 100);
    lines.push({ label: `${pct.nom} (+${pct.montant} %)`, value: extra });
    unique += extra;
  }
  const monthly = chosen.filter((o) => o.type === 'mensuel').reduce((s, o) => s + o.montant, 0);
  const m = chosen.find((o) => o.type === 'mensuel');
  if (m) lines.push({ label: m.nom, value: m.montant, monthly: true });
  return { unique, monthly, from: f.aPartirDe, lines };
}

// couleurs des dalles de l'estimation, de la base (la formule) au sommet
const SLABS = ['#9a3510', '#d9481a', '#ff5a1f', '#ff7a45', '#ffb08a'];

function initEstimate(form) {
  const total = $('[data-estimate-total]');
  const list = $('[data-estimate-lines]');
  const stack = $('[data-estimate-stack]');
  const card = $('.estimate__card');
  const head = $('.estimate__head');
  if (!total) return () => {};

  let odoMain = null;
  let odoMonth = null;
  let prev = null; // dernière estimation affichée (pour l'écart qui s'envole)
  let prevLabels = [];

  // rejoue une animation CSS sur un élément
  const replay = (el, cls) => {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  };

  // la pile : une dalle par ligne (formule + options) ; les nouvelles tombent, les retirées s'envolent
  const pile = (n) => {
    if (!stack) return;
    const live = $$('i:not(.is-out)', stack);
    for (let k = live.length; k < n; k++) {
      const i = document.createElement('i');
      i.style.setProperty('--c', SLABS[Math.min(k, SLABS.length - 1)]);
      i.style.width = `${100 - k * 12}%`;
      if (!reducedMotion) i.className = 'is-new';
      stack.append(i);
    }
    live.slice(n).forEach((i) => {
      if (reducedMotion) return i.remove();
      i.className = 'is-out';
      i.addEventListener('animationend', () => i.remove(), { once: true });
    });
  };

  // l'écart (« +90 € ») monte et s'efface au-dessus du total
  const delta = (txt, minus) => {
    if (reducedMotion) return;
    const d = document.createElement('span');
    d.className = `estimate__delta${minus ? ' is-minus' : ''}`;
    d.setAttribute('aria-hidden', 'true');
    d.textContent = txt;
    (head || total).append(d);
    d.addEventListener('animationend', () => d.remove(), { once: true });
  };

  const render = () => {
    const formule = form.elements.formule.value;
    const opts = $$('input[name="options"]:checked', form).map((i) => i.value);
    const est = computeEstimate(formule, opts);
    total.classList.toggle('is-empty', !est);
    if (!est) {
      odoMain = odoMonth = null;
      prev = null;
      prevLabels = [];
      total.innerHTML =
        formule === 'a-definir'
          ? 'On en parle ensemble<small>Je vous propose la formule adaptée après notre appel.</small>'
          : 'Choisissez une formule<small>L’estimation se calcule en direct.</small>';
      list.innerHTML = '';
      pile(0);
      return;
    }
    if (!odoMain) {
      total.innerHTML =
        '<span class="estimate__from" data-from>dès </span><span data-odo-main></span><span class="estimate__month" data-month> + <span data-odo-month></span>/mois</span>';
      odoMain = odometer($('[data-odo-main]', total));
      odoMonth = odometer($('[data-odo-month]', total));
      // première estimation : le montant roule depuis zéro
      odoMain.set(euros(est.unique).replace(/\d/g, '0'), { instant: true });
      if (est.monthly) odoMonth.set(euros(est.monthly).replace(/\d/g, '0'), { instant: true });
    }
    $('[data-from]', total).hidden = !est.from;
    $('[data-month]', total).hidden = !est.monthly;
    // un tour d'affichage avant de rouler : les colonnes neuves partent bien de zéro
    requestAnimationFrame(() => {
      odoMain?.set(euros(est.unique));
      if (est.monthly) odoMonth?.set(euros(est.monthly));
    });

    if (prev) {
      const du = est.unique - prev.unique;
      const dm = est.monthly - prev.monthly;
      if (du) delta(`${du > 0 ? '+' : '−'}${euros(Math.abs(du))}`, du < 0);
      else if (dm) delta(`${dm > 0 ? '+' : '−'}${euros(Math.abs(dm))}/mois`, dm < 0);
    }
    prev = est;

    list.innerHTML = est.lines
      .map((l) => {
        const fresh = !reducedMotion && prevLabels.length && !prevLabels.includes(l.label);
        return `<li${fresh ? ' class="is-new"' : ''}><span>${l.label}</span><span>${l.from ? 'dès ' : ''}${euros(l.value)}${l.monthly ? '/mois' : ''}</span></li>`;
      })
      .join('');
    prevLabels = est.lines.map((l) => l.label);
    pile(est.lines.length);
    if (!reducedMotion) replay(card, 'is-press');
  };
  form.addEventListener('change', () => {
    render();
    state.coreBeat += 1;
  });
  render();
  return render;
}

/* ───────────── Boutons « Choisir … » des offres ───────────── */
function initChooseButtons(form, renderEstimate) {
  $$('[data-choose]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const select = form.elements.formule;
      select.value = btn.dataset.choose;
      validate(select.closest('.field'));
      renderEstimate();
      scrollToTarget('#contact', {
        onComplete: () => {
          const first = form.elements.nom;
          first.focus({ preventScroll: true });
        },
      });
    });
  });
}

/* ───────────── Envoi ───────────── */
export function initForm() {
  const form = $('[data-form]');
  if (!form) return;
  const fields = $$('.field', form).filter((f) => f.querySelector('[name]') && !f.classList.contains('field--options'));
  const status = $('[data-status]', form);
  const submit = $('[data-submit]', form);
  const success = $('[data-success]', form);
  const renderEstimate = initEstimate(form);
  if (import.meta.env.VITE_DEMO) {
    status.textContent = 'Prototype : l’envoi est simulé, aucun message n’est envoyé.';
  }
  initChooseButtons(form, renderEstimate);

  // validation en direct : à la sortie du champ, puis à chaque frappe une fois touché
  fields.forEach((field) => {
    const el = field.querySelector('input, select, textarea');
    el.addEventListener('blur', () => {
      if (el.value.trim() || field.dataset.touched) {
        field.dataset.touched = '1';
        validate(field);
      }
    });
    el.addEventListener('input', () => field.dataset.touched && validate(field));
    el.addEventListener('change', () => field.dataset.touched && validate(field));
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    status.textContent = '';
    status.classList.remove('is-error');

    let firstInvalid = null;
    fields.forEach((f) => {
      f.dataset.touched = '1';
      if (!validate(f) && !firstInvalid) firstInvalid = f;
    });
    if (firstInvalid) {
      status.textContent = 'Quelques champs sont à compléter.';
      status.classList.add('is-error');
      scrollToTarget(firstInvalid, { offset: -140, onComplete: () => firstInvalid.querySelector('input, select, textarea').focus({ preventScroll: true }) });
      return;
    }

    // champ piège : un robot l'a rempli → on fait semblant que tout va bien
    if (form.elements.site_web_entreprise.value) return showSuccess();

    const data = new FormData(form);
    const opts = data.getAll('options');
    const est = computeEstimate(data.get('formule'), opts);
    const f = formules.find((x) => x.id === data.get('formule'));
    const payload = {
      access_key: WEB3FORMS_KEY,
      subject: `Nouvelle demande de site — ${data.get('nom')}`,
      from_name: 'Site Relief',
      replyto: data.get('email'),
      'Nom et prénom': data.get('nom'),
      'E-mail': data.get('email'),
      'Téléphone': data.get('telephone') || '—',
      'Type de projet': data.get('type_projet'),
      Formule: f ? f.nom : 'À définir ensemble',
      Options: opts.length ? options.filter((o) => opts.includes(o.id)).map((o) => o.nom).join(', ') : 'Aucune',
      'Délai souhaité': data.get('delai') || 'Pas de préférence',
      Projet: data.get('message'),
      'Site apprécié': data.get('site_inspiration') || '—',
      'Estimation affichée': est
        ? `${est.from ? 'dès ' : ''}${euros(est.unique)}${est.monthly ? ` + ${euros(est.monthly)}/mois` : ''} HTVA`
        : '—',
      botcheck: '',
    };

    if (!WEB3FORMS_KEY) {
      if (import.meta.env.DEV || import.meta.env.VITE_DEMO) {
        console.info('[Relief] Pas de VITE_WEB3FORMS_KEY : envoi simulé en développement.', payload);
        return showSuccess();
      }
      return showError();
    }

    submit.disabled = true;
    submit.querySelector('.btn__text').textContent = 'Envoi en cours…';
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.success === false) throw new Error(json.message || res.statusText);
      showSuccess();
    } catch (err) {
      console.error(err);
      showError();
    } finally {
      submit.disabled = false;
      submit.querySelector('.btn__text').textContent = 'Envoyer ma demande';
    }
  });

  function showError() {
    status.classList.add('is-error');
    status.innerHTML =
      'L’envoi n’a pas abouti. Réessayez, ou écrivez-moi directement à <a href="mailto:noa26.baldi@hotmail.com">noa26.baldi@hotmail.com</a>.';
  }

  function showSuccess() {
    const box = $('.form__fields', form);
    const h = form.offsetHeight;
    box.hidden = true;
    success.hidden = false;
    success.style.minHeight = `${Math.max(420, h - 90)}px`;
    requestAnimationFrame(() => success.classList.add('is-visible'));
    success.focus({ preventScroll: true });
    form.reset();
    renderEstimate();
    state.coreBurst += 1;
  }
}
