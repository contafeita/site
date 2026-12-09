/**
 * ContaFeita — utilidades de interface (sem dependências).
 * Formatação pt-BR, leitura de valores digitados, links com parâmetros
 * (para compartilhar um cálculo sem guardar nada no servidor) e
 * impressão da memória de cálculo.
 */
(function (root) {
  'use strict';

  const fmtBRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const fmtNum = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtPct = new Intl.NumberFormat('pt-BR', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 2 });

  function brl(v) { return fmtBRL.format(v); }
  function num(v) { return fmtNum.format(v); }
  function pct(v) { return fmtPct.format(v); }

  /** Aceita "5.000,00", "5000,00", "5000.00" e "5000". Devolve número ou NaN. */
  function parseBRL(text) {
    if (text == null) return NaN;
    let s = String(text).trim().replace(/[R$\s]/g, '');
    if (!s) return NaN;
    if (s.includes(',')) {
      s = s.replace(/\./g, '').replace(',', '.');
    }
    const v = Number(s);
    return isFinite(v) ? v : NaN;
  }

  /** Formata o campo monetário ao sair dele (ex.: 5000 -> 5.000,00). */
  function bindMoneyInput(input) {
    input.addEventListener('blur', () => {
      const v = parseBRL(input.value);
      if (isFinite(v) && v > 0) input.value = num(v);
    });
    input.addEventListener('focus', () => input.select());
  }

  function setError(input, msgEl, msg) {
    if (msg) {
      input.setAttribute('aria-invalid', 'true');
      msgEl.textContent = msg;
      msgEl.classList.add('show');
    } else {
      input.removeAttribute('aria-invalid');
      msgEl.textContent = '';
      msgEl.classList.remove('show');
    }
  }

  /** Lê os parâmetros da URL (para restaurar um cálculo compartilhado). */
  function readParams() {
    return new URLSearchParams(window.location.search);
  }

  /** Constrói a URL atual com os valores do cálculo (sem salvar nada). */
  function buildShareUrl(params) {
    const url = new URL(window.location.href);
    url.search = '';
    for (const [k, v] of Object.entries(params)) {
      if (v !== '' && v != null) url.searchParams.set(k, v);
    }
    return url.toString();
  }

  function copyText(text, btn, doneLabel) {
    const done = () => {
      const original = btn.textContent;
      btn.textContent = doneLabel || 'Link copiado!';
      setTimeout(() => { btn.textContent = original; }, 2200);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else fallbackCopy(text, done);
  }
  function fallbackCopy(text, done) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { /* sem clipboard */ }
    document.body.removeChild(ta);
  }

  /** Preenche um <input> a partir de um parâmetro da URL, se presente. */
  function fillFromParams(input, key, params) {
    const v = params.get(key);
    if (v !== null && v !== '') {
      if (input.type === 'checkbox') input.checked = v === '1';
      else if (input.tagName === 'SELECT') input.value = v;
      else if (input.type === 'radio') { if (input.value === v) input.checked = true; }
      else input.value = v;
    }
  }

  root.ContaFeitaUI = { brl, num, pct, parseBRL, bindMoneyInput, setError, readParams, buildShareUrl, copyText, fillFromParams };
})(typeof self !== 'undefined' ? self : this);
