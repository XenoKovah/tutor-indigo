
// OST2: one light/dark choice across the legacy LMS pages and the MFEs. The LMS toggle
// and indigo's MFE toggle both write the `selected-paragon-theme-variant` cookie on the
// LMS domain (so the MFE host sees it too), but frontend-platform reads the MFE origin's
// localStorage, and with nothing stored it follows the OS dark preference while the
// LMS pages stay light. Before frontend-platform reads it, copy the cookie (or the
// Teak-era `indigo-toggle-dark` one) into localStorage, and default to light.
(function () {
  if (typeof document === 'undefined' || typeof window === 'undefined') { return; }
  try {
    var key = 'selected-paragon-theme-variant';
    var readCookie = function (name) {
      var parts = document.cookie.split('; ');
      for (var i = 0; i < parts.length; i++) {
        if (parts[i].indexOf(name + '=') === 0) { return parts[i].slice(name.length + 1); }
      }
      return null;
    };
    var valid = function (v) { return v === 'dark' || v === 'light'; };
    var fromCookie = readCookie(key);
    if (!valid(fromCookie)) { fromCookie = readCookie('indigo-toggle-dark'); }
    if (valid(fromCookie)) {
      window.localStorage.setItem(key, fromCookie);
    } else if (!valid(window.localStorage.getItem(key))) {
      window.localStorage.setItem(key, 'light');
    }
  } catch (e) { /* storage blocked: frontend-platform falls back on its own */ }
})();

// OST2: CSS that the Teak build appended to @edx/brand SCSS (authn _overrides, dark _extras,
// _learning, _footer). Verawood MFEs no longer compile any brand SCSS (indigo brand CSS loads at
// runtime from PARAGON_THEME_URLS), so the rules are injected here instead. This runs at
// env.config.jsx load in every legacy MFE (authn has no footer slot, so a footer widget can't
// carry them). frontend-platform inserts the theme <link>s at the START of <head>, so this
// <style>, appended at the end, wins ties against the brand. Dark rules key on the attribute
// frontend-platform sets on <html> (authn has no footer, so AddDarkTheme's body-class shim never runs there).
(function () {
  if (typeof document === 'undefined' || document.getElementById('ost2-mfe-css')) { return; }
  var app = '';
  // dotenv-webpack inlines process.env.APP_ID in legacy MFE builds; the frontend-base site build
  // (env.config.compat.jsx also includes this patch) has no process, so it gets no rules.
  try { app = process.env.APP_ID; } catch (e) { app = ''; }
  var D = '[data-paragon-theme-variant="dark"] ';
  // The header theme toggle as the Teak indigo header drew it (measured on p). indigo 3.x's
  // brand colors the track with the primary color, which is near-white in dark mode, so the
  // switch reads as a grey blob there.
  var T = '.theme-toggle-button .toggle-switch .switch ';
  var toggleRules = [
    '.theme-toggle-button .dark-theme-icon > span, .theme-toggle-button .light-theme-icon > span { color: #15376D !important; }',
    T + '.slider { background-color: #1D386A !important; }',
    T + '.slider::before, ' + T + 'input:checked ~ .slider::before { background-color: #FFFFFF !important; }',
    T + 'input:focus ~ .slider { outline-color: #15376D !important; }',
    D + '.theme-toggle-button .dark-theme-icon > span, ' + D + '.theme-toggle-button .light-theme-icon > span { color: #DDDFE2 !important; }',
    D + T + '.slider { background-color: #717D8A !important; box-shadow: 0 0 1px #CCCCCC !important; }',
    D + T + '.slider::before, ' + D + T + 'input:checked ~ .slider::before { background-color: #DDDFE2 !important; }',
    D + T + 'input:focus ~ .slider { outline-color: #CCCCCC !important; }',
  ];
  var rules = {
    authn: [
      '.banner__image .display-2, .banner__heading { overflow-wrap: break-word; word-break: break-word; }',
      '@media (min-width:1200px){ #root .layout{display:flex!important;flex-wrap:nowrap!important}#root .layout>.w-50.d-flex{flex:1 1 auto!important;width:auto!important;max-width:none!important;min-width:0!important}#root .layout>.content{flex:0 0 564px!important;width:564px!important;max-width:564px!important;margin:0!important}}',
      '#root .layout .bg-primary-400{container-type:inline-size!important}',
      '#root .layout .bg-primary-400 h1{max-width:100%!important;width:100%!important;overflow-wrap:normal!important;word-break:keep-all!important;white-space:normal!important;font-size:min(52px,5.3cqi)!important;line-height:1.15!important}',
      '#root .layout .bg-primary-400 h1 .text-accent-a{overflow-wrap:normal!important;word-break:keep-all!important;font-size:min(64px,6.5cqi)!important;line-height:1.1!important}',
    ],
    discussions: [
      D + '.discussion-posts .filter-bar.collapsible-card-lg { background-color: var(--pgn-color-primary-light) !important; }',
      D + '.breadcrumb-menu { background-color: var(--pgn-color-primary-light) !important; }',
      D + '.breadcrumb-menu .btn-outline-primary { color: var(--pgn-color-text-primary) !important; }',
      D + '#main .card { background-color: var(--pgn-color-primary-light) !important; }',
    ],
    learning: [
      D + '.courseware-search { background: var(--pgn-color-body-bg) !important; border-top-color: #777792 !important; color: var(--pgn-color-text-base); }',
      D + '.courseware-search h1, ' + D + '.courseware-search .h2 { color: var(--pgn-color-text-base) !important; }',
      D + '.courseware-search .pgn__searchfield, ' + D + '.courseware-search .pgn__searchfield-form, ' + D + '.courseware-search .pgn__searchfield_wrapper { background-color: var(--pgn-color-primary-light) !important; }',
      D + '.courseware-search .form-control { background-color: var(--pgn-color-primary-light) !important; color: var(--pgn-color-text-base) !important; border-color: #777792 !important; }',
      D + '.courseware-search .courseware-search__results-summary { color: var(--pgn-color-text-primary) !important; }',
      D + '.courseware-search .courseware-search-results__title, ' + D + '.courseware-search .courseware-search-results__title > span { color: var(--pgn-color-text-base) !important; }',
      D + '.courseware-search .courseware-search-results__item:not(:first-child) { border-top-color: #777792 !important; }',
      D + '.courseware-search .nav-link.active { color: #C9D6FF !important; }',
      D + '.courseware-search .pgn__searchfield__button.btn-primary { color: var(--pgn-color-text-base) !important; }',
      '.course-outline-tab .col-auto.p-0 > .pgn__icon.text-gray-400, .course-outline-tab .col-auto.p-0 > .pgn__icon.text-success { display: none !important; }',
      '.outline-sidebar .course-sidebar-section > button > .col-auto.p-0, .outline-sidebar .collapsible-trigger > .col-auto.p-0 { display: none !important; }',
    ],
    'learner-dashboard': [
      '.sidebar-column { display: none !important; }',
      '.course-list-column { flex: 0 0 100% !important; max-width: 100% !important; }',
      '.course-filter-controls-container { display: none !important; }',
    ],
  }[app] || [];
  if (app) { rules = toggleRules.concat(rules); }
  if (!rules.length) { return; }
  var style = document.createElement('style');
  style.id = 'ost2-mfe-css';
  style.textContent = rules.join('\n');
  document.head.appendChild(style);
})();
