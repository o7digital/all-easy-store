'use strict';
// Spanish is the default for the Mexican storefront. Explicit language links also work when shared.
const languageKey = 'alleasy.language';
const requestedLanguage = new URLSearchParams(location.search).get('lang');
let savedLanguage;
try { savedLanguage = localStorage.getItem(languageKey); } catch {}
const language = ['es', 'en'].includes(requestedLanguage) ? requestedLanguage : savedLanguage === 'en' ? 'en' : 'es';
try { localStorage.setItem(languageKey, language); } catch {}
const tr = (es, en) => language === 'en' ? en : es;
const locale = tr('es-MX', 'en-US');
const englishCategories = ['Technology', 'Home & living', 'Fashion', 'Mobility', 'Pets'];

function localizedURL(path) {
  const url = new URL(path, location.origin);
  if (language === 'en' || requestedLanguage === 'es') url.searchParams.set('lang', language);
  return url.pathname + url.search + url.hash;
}
function updateLanguageLinks() {
  document.querySelectorAll('[data-language]').forEach(link => {
    const url = new URL(location.href);
    url.searchParams.set('lang', link.dataset.language);
    link.href = url.pathname + url.search + url.hash;
    if (link.dataset.language === language) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  });
}
function replaceAddress(path) {
  history.replaceState(null, '', path);
  updateLanguageLinks();
}
function initializeLanguage() {
  document.documentElement.lang = locale;
  updateLanguageLinks();
  window.addEventListener('hashchange', updateLanguageLinks);
  if (language !== 'en') return;
  document.querySelectorAll('[data-en]').forEach(el => { el.textContent = el.dataset.en; });
  document.querySelectorAll('[data-en-aria]').forEach(el => { el.setAttribute('aria-label', el.dataset.enAria); });
  document.querySelectorAll('[data-en-title]').forEach(el => { el.title = el.dataset.enTitle; });
  document.querySelectorAll('[data-en-role]').forEach(el => { el.setAttribute('aria-roledescription', el.dataset.enRole); });
  document.querySelectorAll('[data-en-content]').forEach(el => { el.content = el.dataset.enContent; });
  document.querySelectorAll('a[href^="/index.html"]:not([data-language])').forEach(link => { link.href = localizedURL(link.getAttribute('href')); });
  document.title = 'All Easy Store Mexico | Online store for home, technology and pets';
  document.querySelector('link[rel="canonical"]').href = 'https://www.alleasystore.com/?lang=en';
  document.querySelector('meta[property="og:url"]').content = 'https://www.alleasystore.com/?lang=en';
  document.querySelector('.privacy-panel').replaceChildren(document.querySelector('#privacy-en').content.cloneNode(true));
  document.querySelector('.privacy-back').href = localizedURL('/index.html');
}
