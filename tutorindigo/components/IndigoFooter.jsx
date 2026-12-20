
// Links-only replacement for @edly-io/indigo-frontend-component-footer: same
// wrapper/nav markup and classes (so the brand package's light/dark footer CSS
// still applies), but without the "Powered by" Tutor/Open edX logos and the
// "Copyrights (c)YEAR. All Rights Reserved." line. Link URLs are used verbatim
// because OST2's footer links are absolute (https://ost2.fyi/...).
const IndigoFooter = () => {
  const footerNavLinks = getConfig().INDIGO_FOOTER_NAV_LINKS || [];
  const ost2MfeCss = { __html: `.wrapper-footer .nav-colophon a{color:#1a1a1a !important;}[data-paragon-theme-variant="dark"] .wrapper-footer .nav-colophon a{color:#f8f8f8 !important;}.wrapper-footer .nav-colophon a:hover,.wrapper-footer .nav-colophon a:focus{text-decoration:underline;}[data-paragon-theme-variant="dark"] .pgn__stateful-btn.btn-primary{color:#0d0d0e !important;}[data-paragon-theme-variant="dark"] .pgn__searchfield__button.btn-primary{color:#0d0d0e !important;}[data-paragon-theme-variant="dark"] select{color-scheme:dark;}[data-paragon-theme-variant="dark"] select option,[data-paragon-theme-variant="dark"] select optgroup{background-color:#292a2c;color:#f8f8f8;}[data-paragon-theme-variant="dark"] .tox .tox-toolbar-overlord,[data-paragon-theme-variant="dark"] .tox .tox-toolbar,[data-paragon-theme-variant="dark"] .tox .tox-toolbar__primary,[data-paragon-theme-variant="dark"] .tox .tox-toolbar__overflow{background-color:#292a2c !important;}[data-paragon-theme-variant="dark"] .tox .tox-tbtn svg{fill:#f8f8f8 !important;}[data-paragon-theme-variant="dark"] .tox .tox-tbtn--disabled svg,[data-paragon-theme-variant="dark"] .tox .tox-tbtn:disabled svg{fill:rgba(248,248,248,.4) !important;}[data-paragon-theme-variant="dark"] .tox .tox-tbtn:hover{background-color:#36383b !important;}[data-paragon-theme-variant="dark"] .tox .tox-tbtn__select-label,[data-paragon-theme-variant="dark"] .tox .tox-statusbar,[data-paragon-theme-variant="dark"] .tox .tox-statusbar a,[data-paragon-theme-variant="dark"] .tox .tox-statusbar__path-item{color:#dddfe2 !important;}[data-paragon-theme-variant="dark"] .pgn__form-switch-helper-text{color:#b0b0b0 !important;}[data-paragon-theme-variant="dark"] #root .alert.alert-success a.inline-link{background:none;color:#aec7f6;padding:0;}` };

  // Style objects are consts, not inline props, because a double open-brace is a Jinja print.
  const telescopeWrapStyle = { textAlign: 'center', margin: '12px 0 0' };
  const telescopeImgStyle = { height: '165px', width: 'auto' };

  return (
    <div className="wrapper wrapper-footer">
      {/* OST2: this <style> renders on EVERY MFE (the footer is global), so it carries a
          few app-wide dark-mode contrast fixes that the brand theme missed:
          - footer nav links: bare <a> stuck at brand slate #374151 (~1.9:1 on dark) ->
            near-black in light, near-white in dark.
          - .pgn__stateful-btn.btn-primary (e.g. the staff "View as" Submit on the learner
            dashboard): white text stayed on the light-accent (#aec7f6) dark-mode button bg
            (1.7:1) -> near-black, matching how the brand already darkens btn-primary text in
            dark. Only the filled variant: link-style stateful buttons ("Bookmark this page",
            account "Reset Password") sit on the dark page and must keep light text. The
            course-search Search button is the same case.
          - select option lists: light text inherited onto the browser's white option list.
          - TinyMCE (discussion post editor): navy toolbar icons on the dark toolbar, and a
            white strip behind it.
          - .pgn__form-switch-helper-text: #707070 helper stuck in both themes (3.9:1 on
            dark) -> lighter grey in dark.
          - a.inline-link inside a success alert (Li'l Stranger mascot links, Timing Feedback
            numbers): the brand's dark `.alert.alert-success a` rule fills every alert link as a
            light-blue button; its inline-link exemption does not cover this selector. */}
      <style dangerouslySetInnerHTML={ost2MfeCss} />
      <footer id="footer" className="tutor-container">
        <div className="footer-top">
          {footerNavLinks.length > 0 && (
            <nav className="nav-colophon" aria-label="About">
              <ol>
                {footerNavLinks.map((link) => (
                  <li key={link.url}>
                    <a href={link.url}>{link.title}</a>
                  </li>
                ))}
              </ol>
            </nav>
          )}
          {/* Li'l Stranger peering up at the links; links to the LMS hello page. */}
          <div className="lil-stranger-telescope" style={telescopeWrapStyle}>
            <a href={`${getConfig().LMS_BASE_URL}/lil-stranger/`}>
              <img
                src={`${getConfig().LMS_BASE_URL}/lil-stranger/telescope.webp`}
                alt="Looking for how to help..."
                style={telescopeImgStyle}
              />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
