
// OST2: CSS for same-origin iframes (the course-home LmsHtmlFragment srcDoc frames). The
// cross-origin #unit-iframe is themed by the LMS's own dark-theme.js. The LmsHtmlFragment
// srcDoc script uses the same style id, so each iframe gets at most one dark style.
const OST2_IFRAME_DARK_STYLE_ID = 'ost2-iframe-dark';
const OST2_IFRAME_DARK_CSS = 'body{background-color:#0D0D0E;color:#F8F8F8;}'
  + 'h1,h2,h3,h4,h5,h6,p,li,span,div,td,th,dt,dd,label,blockquote,figcaption{color:#F8F8F8 !important;}'
  + 'a,a *{color:#AEC7F6 !important;}a:hover{color:#d3d3d3 !important;}'
  + '.forum-nav-refine-bar,.forum-nav-sort-control,.forum-nav-thread-list,.forum-nav,.forum-nav-load-more{background-color:#0D0D0E !important;}'
  + '.forum-nav-refine-bar,.forum-nav-refine-bar *,.forum-nav-sort-control,.forum-nav-sort-control select,.forum-nav-load-more a{color:#F8F8F8 !important;}'
  + 'table th,table thead th{background-color:#292A2C !important;}'
  + '.done_unmark,.done_mark{background-color:#292A2C !important;}';

const ost2PageIsDark = () => document.documentElement.getAttribute('data-paragon-theme-variant') === 'dark';

// OST2: the RGG widgets (and the RGG dashboard on LMS pages) key on the Teak-era
// `indigo-dark-theme` body class, so keep that class in step with the attribute.
const ost2SyncDarkBodyClass = () => {
  document.body.classList.toggle('indigo-dark-theme', ost2PageIsDark());
};

const AddDarkTheme = () => {
  const isDarkVariantEnabled = getConfig().INDIGO_ENABLE_DARK_TOGGLE;

  const addDarkThemeToIframes = () => {
    Array.from(document.getElementsByTagName('iframe')).forEach((frame) => {
      const doc = frame.contentDocument;
      if (!doc || !doc.head || doc.getElementById(OST2_IFRAME_DARK_STYLE_ID)) { return; }
      const style = doc.createElement('style');
      style.id = OST2_IFRAME_DARK_STYLE_ID;
      style.textContent = OST2_IFRAME_DARK_CSS;
      doc.head.appendChild(style);
    });
  };

  useEffect(() => {
    const rootObserver = new MutationObserver(ost2SyncDarkBodyClass);
    rootObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-paragon-theme-variant'],
    });

    if (isDarkVariantEnabled && getStoredThemeVariant() === 'dark') {
      applyThemeVariant('dark');
    }
    ost2SyncDarkBodyClass();

    // The footer mounts before the MFE content, so watch the DOM for iframes for 15 s.
    const observer = new MutationObserver(() => { if (ost2PageIsDark()) { addDarkThemeToIframes(); } });
    if (isDarkVariantEnabled && ost2PageIsDark()) {
      observer.observe(document.body, { childList: true, subtree: true });
      setTimeout(() => observer.disconnect(), 15000);
    }

    return () => {
      observer.disconnect();
      rootObserver.disconnect();
    };
  }, []);

  return (<div />);
};
