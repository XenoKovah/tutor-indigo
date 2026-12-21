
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
  // The header and body text as the Teak indigo brand (@edly-io/indigo-brand-openedx 2.x,
  // paragon/_header.scss) drew them on p; brand 3.x dropped its per-MFE SCSS. Values measured on p.
  var L = 'html:not([data-paragon-theme-variant="dark"]) ';
  var H = '#root header.site-header-desktop ';
  var LH = '#root header.learning-header ';
  var lockupText = LH + '.course-title-lockup > div:first-child ';
  var parityRules = [
    // The Teak brand's light body text and gray-700 were #4B5563 in the learner MFEs (Help link,
    // course tabs, discussion nav); brand 3.x uses #454545, which is what Studio showed on Teak.
    app === 'authoring' ? '' : L + '{ --pgn-color-body-base: #4B5563; --pgn-color-gray-700: #4B5563; }',
    H + '.logo img.logo-image, ' + LH + '.logo img.logo-image { height: 21px !important; width: auto !important; }',
    H + '.secondary-menu-container > a.nav-link { font-size: 18px !important; line-height: 28px !important; color: #4B5563 !important; }',
    D + H + '.secondary-menu-container > a.nav-link { color: #AEC7F6 !important; }',
    L + H + '.main-nav a.nav-link { color: #374151 !important; }',
    // Course title above the org/number line, as the Teak indigo header fork laid it out.
    LH + '> .container-xl { padding-top: 0 !important; padding-bottom: 0 !important; }',
    lockupText + '{ display: flex !important; flex-direction: column-reverse; padding-top: 13px; line-height: 18px; }',
    lockupText + '.course-title { font-size: 14px !important; line-height: 14px !important; }',
    lockupText + '> span.small { font-size: 12px !important; line-height: 12px !important; color: #515661 !important; }',
    L + lockupText + '.course-title { color: #111827 !important; }',
    D + lockupText + '> span.small { color: #DDDFE2 !important; }',
    // header 8.x's own SCSS paints .learning-header white; only the discussions bundle includes it.
    D + 'header.learning-header { background-color: transparent !important; }',
    // The Teak dark theme set primary-500 to the dark primary; brand 3.x's dark token is a gray.
    D + '.text-primary-500 { color: #AEC7F6 !important; }',
  ];
  // Prefixed with "html body" to outrank brand 3.x's dark rule that zeroes these corners.
  var NB = 'html body #root .header-action-bar .navbar .nav-button-group .nav-item';
  var J = '.page__account-settings .row .col-md-3 .jump-nav ul li';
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
      // Teak brand _discussion.scss: My posts / All posts / Topics / Learners as one bordered group.
      NB + ' .nav-link { border: 1px solid #E5E7EB !important; margin-right: -1px; border-radius: 0 !important; }',
      NB + ':first-of-type .nav-link { border-top-left-radius: 6px !important; border-bottom-left-radius: 6px !important; }',
      NB + ':last-of-type .nav-link { border-top-right-radius: 6px !important; border-bottom-right-radius: 6px !important; }',
      '#root .header-action-bar .btn.btn-brand { border-width: 0; }',
      // Unread post titles are bold, as on Teak (Paragon 23's font-weight-500 now beats font-weight-bolder).
      '.font-weight-500.font-weight-bolder { font-weight: 700 !important; }',
      // ost2_forum_profile_links' "(profile)" anchor inherits the white author text in dark mode.
      D + '.author-profile-link { color: #AEC7F6 !important; }',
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
      D + '.btn-inverse-outline-primary { color: #FFFFFF !important; border-color: #FFFFFF !important; }',
    ],
    'learner-dashboard': [
      '.sidebar-column { display: none !important; }',
      '.course-list-column { flex: 0 0 100% !important; max-width: 100% !important; }',
      '.course-filter-controls-container { display: none !important; }',
      L + '.course-card-title { color: #000000 !important; }',
      D + '.course-card-title { color: #F8F8F8 !important; }',
      D + '.pgn__card-footer .btn-primary, ' + D + '.pagination .btn-primary { color: #4B5563 !important; }',
    ],
    // The account side nav and column widths from the Teak brand's paragon/_account.scss, whose
    // selectors named Teak's col-md-2 / col-md-10 (Verawood: col-md-3 / col-md-9).
    account: [
      '.page__account-settings { max-width: 1600px !important; margin: 0 auto; padding: 35px 15px 20px !important; }',
      J + ' { margin: 0 0 2px; }',
      J + ' a { display: block; font-size: 14px; font-weight: 500; line-height: 20px; color: #15376D; text-decoration: none; padding: 8px 12px; border-radius: 6px; }',
      J + '.font-weight-bold a, ' + J + ' a:hover { background: #F2F7F8; color: #15376D; text-decoration: none; }',
      D + J + ' a { color: #AEC7F6; }',
      D + J + '.font-weight-bold a, ' + D + J + ' a:hover { background: #292A2C; color: #AEC7F6; }',
      '@media (min-width: 768px) { .page__account-settings .row .col-md-3 { flex: 0 0 240px; max-width: 240px; padding: 0 0 30px; } .page__account-settings .row .col-md-9 { flex: 0 0 500px; max-width: 500px; padding: 0 0 0 50px; } }',
      '@media (min-width: 992px) { .page__account-settings .row .col-md-9 { flex: 0 0 750px; max-width: 750px; } }',
      D + '.page__account-settings .btn-link:not(.ml-3) { color: #AEC7F6 !important; }',
    ],
    authoring: [
      'header.pgn__action-row img.logo { height: 28px !important; width: auto !important; }',
      '.studio-home-tabs a.nav-link { font-size: 18px !important; line-height: 28px !important; }',
      L + '.studio-home-tabs a.nav-link:not(.active) { color: #454545 !important; }',
      D + '.studio-home-tabs a.nav-link:not(.active) { color: #AEC7F6 !important; }',
      '.card-item-title { font-weight: 400 !important; }',
      'header.pgn__action-row img.logo { padding-top: 16px !important; padding-bottom: 16px !important; }',
      L + 'header.pgn__action-row .btn-icon-primary, ' + L + 'header.pgn__action-row .dropdown-toggle.btn-outline-primary { color: #0A3055 !important; }',
      L + '.sub-header-actions .btn-outline-primary { color: #0A3055 !important; border-color: #0A3055 !important; }',
      L + '.studio-home-tabs a.nav-link.active { color: #0A3055 !important; }',
      '.card-item.pgn__card { border-radius: 6px !important; }',
      D + '.card-item.pgn__card { border-color: #777792 !important; box-shadow: 0 1px 2px rgba(0,0,0,.15), 0 1px 4px rgba(0,0,0,.15) !important; }',
    ],
  }[app] || [];
  if (app) { rules = toggleRules.concat(parityRules, rules); }
  if (!rules.length) { return; }
  var style = document.createElement('style');
  style.id = 'ost2-mfe-css';
  style.textContent = rules.join('\n');
  document.head.appendChild(style);
})();
