$(document).ready(function() {
    'use strict';

    const themeCookie = 'selected-paragon-theme-variant';

    // OST2 (Verawood): indigo 22 renamed the theme cookie from 'indigo-toggle-dark'
    // to Paragon's 'selected-paragon-theme-variant', which the MFEs read too. Carry
    // a learner's Teak-era choice over once, so the upgrade doesn't reset it.
    (function migrateTeakThemeCookie(){
      const oldValue = $.cookie('indigo-toggle-dark');
      const newValue = $.cookie(themeCookie);
      if ((oldValue === 'dark' || oldValue === 'light') && newValue !== 'dark' && newValue !== 'light') {
        $.cookie(themeCookie, oldValue, { domain: window.location.hostname, expires: 90, path: '/' });
        window.localStorage.setItem(themeCookie, oldValue);
      }
    })();

    // OST2: forward the current theme down to nested cross-origin iframes (e.g.
    // the r0x0r_arcade games embedded from ost2.fyi). CSS cannot cross an iframe
    // boundary and the games cannot read this domain's cookie, so each game
    // listens for a postMessage {'indigo-toggle-dark':'dark'|'light'} and toggles
    // its own .ost2-dark class (defaulting to light when no message arrives).
    // Sent on every applyThemeOnPage() (initial load + runtime toggle) and on
    // demand via the ost2GameThemeRequest handshake in the message listener.
    function broadcastThemeToChildIframes(themeVal){
      try {
        const frames = document.getElementsByTagName('iframe');
        for (let i = 0; i < frames.length; i++) {
          try {
            if (frames[i].contentWindow) {
              frames[i].contentWindow.postMessage({ 'indigo-toggle-dark': themeVal }, '*');
            }
          } catch (e) { /* cross-origin frame not ready yet; the handshake covers it */ }
        }
      } catch (e) { /* no-op */ }
    }

    function applyThemeOnPage(){
      const theme = $.cookie(themeCookie);
      {% if INDIGO_ENABLE_DARK_TOGGLE %}
      $('body').toggleClass("indigo-dark-theme", theme === 'dark');       // append or remove dark-class based on cookie-value
      // update expiry
      $.cookie(themeCookie, theme, { domain: window.location.hostname, expires: 90, path: '/' });
      broadcastThemeToChildIframes(theme === 'dark' ? 'dark' : 'light');  // OST2: keep embedded games in sync
      {% endif %}
      updateAccessibility();
    }

    function setThemeToggleBtnState(){
      const theme = $.cookie(themeCookie);
      $("#toggle-switch-input").prop("checked", theme === 'dark');
      updateAccessibility();
    }

    function updateAccessibility() {
      const theme = $.cookie(themeCookie);
      const textWrapper = $('#theme-label');
      if (theme === 'dark') {
        textWrapper.text('Switch to Light Mode');
        textWrapper.attr('aria-checked', 'true');
      } else {
        textWrapper.text('Switch to Dark Mode');
        textWrapper.attr('aria-checked', 'false');
      }
    }

    function saveThemeVariant(variant){
      {% if INDIGO_ENABLE_DYNAMIC_THEME %}
      const dynamicTheme = window.indigoDynamicTheme;
      if (dynamicTheme && typeof dynamicTheme.saveVariant === 'function') {
        return dynamicTheme.saveVariant(variant);
      }
      {% endif %}
      return Promise.resolve();
    }

    function toggleTheme(){
      const themeValue = $.cookie(themeCookie) === 'dark' ? 'light' : 'dark';
      $.cookie(themeCookie, themeValue, { domain: window.location.hostname, expires: 90, path: '/' });
      window.localStorage.setItem(themeCookie, themeValue);
      applyThemeOnPage();
      saveThemeVariant(themeValue);
    }

    // Listener for updating the theme inside an iframe
    window.addEventListener("message", function(e){
      if (e.data && e.data["indigo-toggle-dark"]){
        applyThemeOnPage();
      }
      // OST2: a nested game iframe asks for the current theme on its own load,
      // covering the race where the game mounts after applyThemeOnPage() already
      // broadcast. Reply directly to the requesting frame with 'dark'/'light'.
      if (e.data && e.data["ost2GameThemeRequest"] && e.source){
        const currentTheme = $.cookie(themeCookie) === 'dark' ? 'dark' : 'light';
        try { e.source.postMessage({ 'indigo-toggle-dark': currentTheme }, '*'); } catch (err) { /* no-op */ }
      }
    });

    applyThemeOnPage();  // loading theme on page load
    setThemeToggleBtnState(); // check/uncheck toggle btn based on theme

    $('#toggle-switch').on('change', toggleTheme);
    $('#toggle-switch-input').on('keydown', function (event) {
      if (event.key === "Enter") {
          toggleTheme();
      }
    });
});
