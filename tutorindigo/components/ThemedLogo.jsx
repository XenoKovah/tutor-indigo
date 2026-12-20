
// OST2: the theme's own logos, served by the LMS theming view (the same URLs the legacy
// LMS header uses). logo-dark.png is the white-on-black variant for dark mode.
const ThemedLogo = () => {
  const config = getConfig();
  const BASE_URL = config.LMS_BASE_URL;
  const siteName = config.SITE_NAME || 'OpenSecurityTraining2';

  return (
    <>
      <style>
        {`
          #root header .logo-image.logo-white {
            display: none;
          }
          [data-paragon-theme-variant="dark"] #root header .logo-image {
            display: none;
          }
          [data-paragon-theme-variant="dark"] #root header .logo-white {
            display: block;
          }
        `}
      </style>
      <a href={`${BASE_URL}/dashboard`} title={siteName} className="logo">
        <img className="logo-image" src={`${BASE_URL}/theming/asset/images/logo.png`} alt={siteName} />
        <img className="logo-image logo-white" src={`${BASE_URL}/theming/asset/images/logo-dark.png`} alt={siteName} />
      </a>
    </>
  );
};
