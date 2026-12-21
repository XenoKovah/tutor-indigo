from __future__ import annotations

import hashlib
import itertools
import json
import os
import typing as t
from glob import glob

import importlib_resources
from tutor import exceptions, hooks
from tutor.__about__ import __version_suffix__
from tutormfe.hooks import (
    FRONTEND_COMPAT_SLOTS,
    MFE_APPS,
    MFE_ATTRS_TYPE,
    PLUGIN_SLOTS,
)

from .__about__ import __version__

# Handle version suffix in main mode, just like tutor core
if __version_suffix__:
    __version__ += "-" + __version_suffix__


# brand-openedx version used for the MFE styles. After every change in
# edly-io/brand-openedx, a new tag must be used to avoid using cached changes
BRAND_VERSION = "indigo-3.1.1"

# OST2: the MFEs load the brand CSS from our own MFE host instead of the jsdelivr
# CDN. The mfe image build fetches the compiled files once from the commit behind
# BRAND_VERSION and checks each against its sha256, so a moved tag or a changed file
# fails the build. To move to a new BRAND_VERSION, update the commit and the hashes.
BRAND_COMMIT = "269d04a5ca24c448aeb1583b9c0d2391314698e6"
BRAND_CSS_SHA256 = {
    "core.min.css": "06424d8f4cbe364c2541102cdcb825455744601bd5c814be8efc29adeb8806f9",
    "light.min.css": "82a2e802dede69a30e93ab053dfa6f4bc63f03eef1256faae6667b532e9a8fbd",
    "dark.min.css": "148bfc5381bcc5d6d015c8552ffe9263428872248933076e6806c86d270c1ad1",
}
# OST2: the Inter font, served by our own hosts instead of Google Fonts. The files in
# templates/inter-v21/ are the variable-weight woff2 files Google Fonts serves for
# Inter v21 (weights 400-800), one per unicode subset, under the SIL Open Font License
# (OFL.txt). The same files are rendered into the mfe image and both Open edX themes,
# and indigo_inter_font_faces() writes the @font-face rules for each.
INTER_DIR = "inter-v21"
INTER_SUBSETS = [
    ("cyrillic-ext", "U+0460-052F, U+1C80-1C8A, U+20B4, U+2DE0-2DFF, U+A640-A69F, U+FE2E-FE2F"),
    ("cyrillic", "U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116"),
    ("greek-ext", "U+1F00-1FFF"),
    ("greek", "U+0370-0377, U+037A-037F, U+0384-038A, U+038C, U+038E-03A1, U+03A3-03FF"),
    ("vietnamese", "U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB"),
    ("latin-ext", "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF"),
    ("latin", "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD"),
]
# The @import in the brand's core.min.css that the mfe image replaces with our copy.
BRAND_GOOGLE_FONTS_IMPORT = (
    'url("https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap")'
)


def _content_key(*parts: t.Any) -> str:
    return hashlib.sha256(json.dumps(parts, sort_keys=True).encode()).hexdigest()[:10]


# The mfe Caddyfile serves /indigo-brand/* with a one-year "immutable" cache header, so
# browsers never re-fetch a URL they have. Each served path therefore carries a hash of
# what decides its files' content, and any change to them gets a new URL. (Replacing the
# Inter woff2 files themselves also needs a new INTER_DIR.)
INTER_SERVE_PATH = f"/indigo-brand/{INTER_DIR}-{_content_key(INTER_SUBSETS)}"
BRAND_SERVE_PATH = "/indigo-brand/{}-{}".format(
    BRAND_VERSION,
    _content_key(BRAND_CSS_SHA256, BRAND_GOOGLE_FONTS_IMPORT, INTER_SERVE_PATH),
)


# OST2: the MFEs load the "Powered by Open edX" footer logo from our MFE host instead of
# logos.openedx.org. templates/indigo-logos/ holds a copy; the MFE builds rewrite the URL.
OPENEDX_LOGO_URL = "https://logos.openedx.org/open-edx-logo-tag.png"
LOGOS_DIR = "indigo-logos"
LOGO_SERVE_PATH = "/indigo-brand/logos-{}".format(
    hashlib.sha256(
        (
            importlib_resources.files("tutorindigo")
            / "templates"
            / LOGOS_DIR
            / "open-edx-logo-tag.png"
        ).read_bytes()
    ).hexdigest()[:10]
)
# OST2: MathJax 3 for the discussions and ORA grading MFEs, served by our MFE host
# instead of cdn.jsdelivr.net / cdnjs.cloudflare.com. The mfe image build fetches the
# npm package once and checks its sha256. A new version gets a new URL.
MATHJAX3_VERSION = "3.2.2"
MATHJAX3_SHA256 = "1b9c0a1c44df864e915690558e72adb9cc5203360daefd385084ced3b6c64c09"
MATHJAX3_SERVE_PATH = f"/indigo-brand/mathjax-{MATHJAX3_VERSION}"
MATHJAX3_SCRIPT = f"{MATHJAX3_SERVE_PATH}/tex-mml-chtml.js"


def indigo_inter_font_faces(url_prefix: str) -> str:
    """@font-face rules for the self-hosted Inter files found at url_prefix."""
    return "\n".join(
        "@font-face { font-family: 'Inter'; font-style: normal; font-weight: 400 800; "
        f"font-display: swap; src: url('{url_prefix}inter-{subset}.woff2') format('woff2'); "
        f"unicode-range: {unicode_range}; }}"
        for subset, unicode_range in INTER_SUBSETS
    )


hooks.Filters.ENV_TEMPLATE_VARIABLES.add_item(
    ("indigo_inter_font_faces", indigo_inter_font_faces)
)

################# Configuration
config: t.Dict[str, t.Dict[str, t.Any]] = {
    # Add here your new settings
    "defaults": {
        "VERSION": __version__,
        "WELCOME_MESSAGE": "\"The more you learn, the more you earn.\" - Warren Buffet",
        "PRIMARY_COLOR": "#3b85ff",
        "ENABLE_DARK_TOGGLE": True,
        # OST2: off. The dynamic theme lets each learner pick colors; it needs the
        # indigo_theme Django app (its own DB tables) and an API call per MFE page.
        "ENABLE_DYNAMIC_THEME": False,
        # Footer links are dictionaries with a "title" and "url"
        # To remove all links, run:
        # tutor config save --set INDIGO_FOOTER_NAV_LINKS=[]
        "FOOTER_NAV_LINKS": [
            {"title": "About", "url": "https://ost2.fyi/About.html"},
            # Per-box ToS: the MFE footer is served from apps.<LMS_HOST>, so a bare
            # relative "/tos" would resolve against the MFE host and 404. Build the
            # absolute LMS URL instead, so every box links to its own ToS page.
            {"title": "ToS", "url": "{{ 'https' if ENABLE_HTTPS else 'http' }}://{{ LMS_HOST }}/tos"},
            {"title": "Learning Paths", "url": "https://ost2.fyi/Learning-Paths.html"},
            {"title": "How to Help", "url": "https://ost2.fyi/How-to-Help.html"},
        ],
        # Base URL of the compiled brand-openedx CSS (core, light and dark
        # .min.css files) loaded by the MFEs. OST2: served by the mfe container,
        # so a host-relative path resolves on whatever host serves the MFEs.
        "BRAND_CSS_BASE_URL": BRAND_SERVE_PATH,
        # Local brand-openedx checkout, used by "tutor dev" only
        "BRAND_OPENEDX_PATH": "",
        "BRAND_OPENEDX_DEV_PORT": 3000,
        "BRAND_OPENEDX_DEV_DOCKER_IMAGE": "docker.io/node:22",
    },
    "unique": {},
    "overrides": {},
}

# Theme templates
hooks.Filters.ENV_TEMPLATE_ROOTS.add_item(
    str(importlib_resources.files("tutorindigo") / "templates")
)
# This is where the theme is rendered in the openedx build directory
hooks.Filters.ENV_TEMPLATE_TARGETS.add_items(
    [
        ("indigo_OST2_teak", "build/openedx/themes"),
        ("indigo_OST2_teak/env.config.jsx", "plugins/mfe/build/mfe"),
        # OST2: the self-hosted Inter font (see INTER_DIR)
        (INTER_DIR, "plugins/mfe/build/mfe"),
        (INTER_DIR, "build/openedx/themes/indigo_OST2_teak/lms/static/fonts"),
        (INTER_DIR, "build/openedx/themes/indigo_OST2_teak/cms/static/fonts"),
        # OST2: the self-hosted Open edX logo (see LOGO_SERVE_PATH)
        (LOGOS_DIR, "plugins/mfe/build/mfe"),
    ],
)

# Force the rendering of scss files, even though they are included in a
# "partials" directory
hooks.Filters.ENV_PATTERNS_INCLUDE.add_items(
    [
        r"indigo_OST2_teak/lms/static/sass/partials/lms/theme/",
        r"indigo_OST2_teak/cms/static/sass/partials/cms/theme/",
    ]
)

# OST2: redirect the platform "About" marketing link to the external ost2.fyi
# About page (matching the MFE footer "About" in FOOTER_NAV_LINKS above). The
# legacy LMS footer/nav About AND the certificate page's "Learn more about
# OpenSecurityTraining2" link both resolve via marketing_link('ABOUT')
# (certificate page: branding_api.get_about_url() -> get_url('ABOUT') ->
# marketing_link, returned verbatim with no re-absolutization). MKTG_URL_OVERRIDES
# is checked FIRST in marketing_link() (top priority, no ENABLE_MKTG_SITE needed),
# so this single override redirects EVERY marketing_link('ABOUT') -- there are no
# hardcoded /about links -- to https://ost2.fyi/About.html. LMS-only (the About
# link is never rendered in Studio). globals().get keeps any pre-existing overrides
# and is NameError-safe if MKTG_URL_OVERRIDES is somehow undefined upstream.
hooks.Filters.ENV_PATCHES.add_item(
    (
        "openedx-lms-common-settings",
        'MKTG_URL_OVERRIDES = {**globals().get("MKTG_URL_OVERRIDES", {}), "ABOUT": "https://ost2.fyi/About.html"}',
    )
)



# init script: set theme automatically
with open(
    os.path.join(
        str(importlib_resources.files("tutorindigo") / "templates"),
        "indigo_OST2_teak",
        "tasks",
        "init.sh",
    ),
    encoding="utf-8",
) as task_file:
    hooks.Filters.CLI_DO_INIT_TASKS.add_item(("lms", task_file.read()))


# Override openedx & mfe docker image names
@hooks.Filters.CONFIG_DEFAULTS.add(priority=hooks.priorities.LOW)
def _override_openedx_docker_image(
    items: list[tuple[str, t.Any]],
) -> list[tuple[str, t.Any]]:
    openedx_image = ""
    mfe_image = ""
    for k, v in items:
        if k == "DOCKER_IMAGE_OPENEDX":
            openedx_image = v
        elif k == "MFE_DOCKER_IMAGE":
            mfe_image = v
    if openedx_image:
        items.append(("DOCKER_IMAGE_OPENEDX", f"{openedx_image}-indigo"))
    if mfe_image:
        items.append(("MFE_DOCKER_IMAGE", f"{mfe_image}-indigo"))
    return items


# Load all configuration entries
hooks.Filters.CONFIG_DEFAULTS.add_items(
    [(f"INDIGO_{key}", value) for key, value in config["defaults"].items()]
)
hooks.Filters.CONFIG_UNIQUE.add_items(
    [(f"INDIGO_{key}", value) for key, value in config["unique"].items()]
)
hooks.Filters.CONFIG_OVERRIDES.add_items(list(config["overrides"].items()))


#  MFEs that are styled using Indigo
indigo_styled_mfes = [
    "learning",
    "learner-dashboard",
    "profile",
    "account",
    "discussions",
    "authoring",
    "catalog",
]

# Add react components and patches from tutor-indigo
for path in itertools.chain(
    glob(
        os.path.join(str(importlib_resources.files("tutorindigo") / "components"), "*")
    ),
    glob(os.path.join(str(importlib_resources.files("tutorindigo") / "patches"), "*")),
):
    with open(path, encoding="utf-8") as patch_file:
        hooks.Filters.ENV_PATCHES.add_item((os.path.basename(path), patch_file.read()))


INDIGO_FOOTER_SLOT = (
    "org.openedx.frontend.layout.footer.v1",
    """
    {
        op: PLUGIN_OPERATIONS.Hide,
        widgetId: 'default_contents',
    },
    {
        op: PLUGIN_OPERATIONS.Insert,
        widget: {
            id: 'indigo_footer',
            type: DIRECT_PLUGIN,
            priority: 1,
            RenderWidget: IndigoFooter,
        },
    },
    {
        op: PLUGIN_OPERATIONS.Insert,
        widget: {
            id: 'read_theme_cookie',
            type: DIRECT_PLUGIN,
            priority: 2,
            RenderWidget: AddDarkTheme,
        },
    },
    {
        op: PLUGIN_OPERATIONS.Insert,
        widget: {
            id: 'indigo_user_theme',
            type: DIRECT_PLUGIN,
            priority: 3,
            RenderWidget: ApplyUserTheme,
        },
    },
    {
        op: PLUGIN_OPERATIONS.Insert,
        widget: {
            id: 'ost2_account_activation_banner',
            type: DIRECT_PLUGIN,
            priority: 4,
            RenderWidget: OST2AccountActivationBanner,
        },
    },
""",
)

INDIGO_FOOTER_COMPAT_SLOT = (
    "org.openedx.frontend.layout.footer.v1",
    """
    {
        op: PLUGIN_OPERATIONS.Insert,
        widget: {
            id: 'indigo_footer',
            type: DIRECT_PLUGIN,
            priority: 1,
            RenderWidget: IndigoFooter,
        },
    },
    {
        op: PLUGIN_OPERATIONS.Insert,
        widget: {
            id: 'indigo_user_theme',
            type: DIRECT_PLUGIN,
            priority: 2,
            RenderWidget: ApplyUserTheme,
        },
    },
""",
)

INDIGO_DESKTOP_SECONDARY_MENU_SLOT = (
    "desktop_secondary_menu_slot",
    """
    {
        op: PLUGIN_OPERATIONS.Insert,
        widget: {
            // OST2: priority below the slot's default content (50) puts the
            // toggle before "Help", where the Teak indigo header had it.
            priority: 10,
            id: 'theme_switch_button',
            type: DIRECT_PLUGIN,
            RenderWidget: ToggleThemeButton,
        },
    },
""",
)

INDIGO_LOGO_SLOT = (
    "logo_slot",
    """
    {
        op: PLUGIN_OPERATIONS.Hide,
        widgetId: 'default_contents',
    },
    {
        op: PLUGIN_OPERATIONS.Insert,
        widget: {
            id: 'custom_logo',
            type: DIRECT_PLUGIN,
            RenderWidget: ThemedLogo,
        }
    }
""",
)

# Frontend-base site compatibility
FRONTEND_COMPAT_SLOTS.add_item(("all", *INDIGO_FOOTER_COMPAT_SLOT))
FRONTEND_COMPAT_SLOTS.add_item(("all", *INDIGO_DESKTOP_SECONDARY_MENU_SLOT))
FRONTEND_COMPAT_SLOTS.add_item(("all", *INDIGO_LOGO_SLOT))

for mfe in indigo_styled_mfes:
    PLUGIN_SLOTS.add_item((mfe, *INDIGO_FOOTER_SLOT))
    if mfe != "learning":
        PLUGIN_SLOTS.add_item((mfe, *INDIGO_DESKTOP_SECONDARY_MENU_SLOT))

# OST2: the learning header (also rendered by the discussions MFE) gets the theme
# toggle before upstream's "Help" link, as the Teak indigo header fork drew it on p.
# Upstream indigo hides that Help link; OST2 keeps it.
for _ost2_learning_header_mfe in ("learning", "discussions"):
    PLUGIN_SLOTS.add_item(
        (
            _ost2_learning_header_mfe,
            "learning_help_slot",
            """
        {
            op: PLUGIN_OPERATIONS.Insert,
            widget: {
                id: 'theme_switch_button',
                type: DIRECT_PLUGIN,
                priority: 10,
                RenderWidget: ToggleThemeButton,
            },
        },
        """,
        )
    )

# OST2: "My Enrolled Courses" / "Discover New Courses" after the course title in
# the learning and discussions headers (Teak's indigo header fork had them).
for _ost2_course_header_mfe in ("learning", "discussions"):
    PLUGIN_SLOTS.add_item(
        (
            _ost2_course_header_mfe,
            "org.openedx.frontend.layout.header_learning_course_info.v1",
            """
        {
            op: PLUGIN_OPERATIONS.Insert,
            widget: {
                id: 'ost2_course_nav_links',
                type: DIRECT_PLUGIN,
                priority: 60,
                RenderWidget: OST2CourseNavLinks,
            },
        },
        """,
        )
    )

PLUGIN_SLOTS.add_items(
    [
        (
            "authoring",
            "org.openedx.frontend.layout.studio_header_search_button_slot.v1",
            """
        {
            op: PLUGIN_OPERATIONS.Insert,
            widget: {
                priority: 10,
                id: 'custom_notification_tray_before',
                type: DIRECT_PLUGIN,
                RenderWidget: ToggleThemeButton,
            },
        },
        """,
        ),
        (
            "authoring",
            "org.openedx.frontend.layout.studio_footer.v1",
            """
            {
                op: PLUGIN_OPERATIONS.Insert,
                widget: {
                    id: 'read_theme_cookie',
                    type: DIRECT_PLUGIN,
                    priority: 2,
                    RenderWidget: AddDarkTheme,
                },
            },
            {
                op: PLUGIN_OPERATIONS.Insert,
                widget: {
                    id: 'indigo_user_theme',
                    type: DIRECT_PLUGIN,
                    priority: 3,
                    RenderWidget: ApplyUserTheme,
                },
            },
        """,
        ),
    ]
)

PLUGIN_SLOTS.add_item(
    (
        "account",
        "org.openedx.frontend.account.additional_profile_fields.v1",
        """
        {
            op: PLUGIN_OPERATIONS.Insert,
            widget: {
                id: 'indigo_theme_settings',
                type: DIRECT_PLUGIN,
                priority: 50,
                RenderWidget: ThemeSettings,
            },
        },
        """,
    )
)

paragon_theme_urls = {
    "core": {
        "urls": {
            "brandOverride": "{{ INDIGO_BRAND_CSS_BASE_URL }}/core.min.css",
        },
    },
    "variants": {
        "light": {
            "urls": {
                "brandOverride": "{{ INDIGO_BRAND_CSS_BASE_URL }}/light.min.css",
            },
        },
        "dark": {
            "urls": {
                "brandOverride": "{{ INDIGO_BRAND_CSS_BASE_URL }}/dark.min.css",
            },
        },
    },
}

frontend_base_theme = {
    "core": {
        "url": "{{ INDIGO_BRAND_CSS_BASE_URL }}/core.min.css",
    },
    "defaults": {
        "light": "light",
        "dark": "dark",
    },
    "variants": {
        "light": {
            "url": "{{ INDIGO_BRAND_CSS_BASE_URL }}/light.min.css",
        },
        "dark": {
            "url": "{{ INDIGO_BRAND_CSS_BASE_URL }}/dark.min.css",
        },
    },
}

hooks.Filters.CONFIG_DEFAULTS.add_item(("PARAGON_THEME_URLS", paragon_theme_urls))

# OST2: bake the brand CSS into the mfe image and serve it from the MFE host.
hooks.Filters.ENV_PATCHES.add_items(
    [
        (
            "mfe-dockerfile-production-final",
            "".join(
                f"ADD --chmod=644 --checksum=sha256:{sha256} "
                f"https://raw.githubusercontent.com/edly-io/brand-openedx/{BRAND_COMMIT}/dist/{name} "
                f"/openedx/dist{BRAND_SERVE_PATH}/{name}\n"
                for name, sha256 in BRAND_CSS_SHA256.items()
            )
            # Serve Inter ourselves: copy the font files in and point core.min.css's
            # Google Fonts @import at them. The grep fails the build if the @import
            # changes and the sed no longer matches.
            + f"COPY {INTER_DIR}/ /openedx/dist{INTER_SERVE_PATH}/\n"
            + f"RUN sed -i 's#{BRAND_GOOGLE_FONTS_IMPORT}#url(\"{INTER_SERVE_PATH}/inter.css\")#' "
            f"/openedx/dist{BRAND_SERVE_PATH}/core.min.css \\\n"
            f"    && ! grep -q fonts.googleapis.com /openedx/dist{BRAND_SERVE_PATH}/core.min.css \\\n"
            f"    && grep -q '{INTER_SERVE_PATH}/inter.css' /openedx/dist{BRAND_SERVE_PATH}/core.min.css\n"
            # The Open edX logo and MathJax 3 (see LOGO_SERVE_PATH and MATHJAX3_VERSION)
            + f"COPY {LOGOS_DIR}/ /openedx/dist{LOGO_SERVE_PATH}/\n"
            + f"ADD --checksum=sha256:{MATHJAX3_SHA256} "
            f"https://registry.npmjs.org/mathjax/-/mathjax-{MATHJAX3_VERSION}.tgz /tmp/mathjax.tgz\n"
            + "RUN mkdir /tmp/mathjax && tar -xzf /tmp/mathjax.tgz -C /tmp/mathjax \\\n"
            f"    && mv /tmp/mathjax/package/es5 /openedx/dist{MATHJAX3_SERVE_PATH} \\\n"
            f"    && mv /tmp/mathjax/package/LICENSE /openedx/dist{MATHJAX3_SERVE_PATH}/ \\\n"
            "    && rm -rf /tmp/mathjax /tmp/mathjax.tgz \\\n"
            f"    && test -f /openedx/dist{MATHJAX3_SCRIPT}\n",
        ),
        # OST2: point the MFEs at the copies above, before webpack builds them so the
        # bundle hashes change too. The checks after the build fail it if an upstream
        # change moves a URL out of reach of the sed.
        (
            "mfe-dockerfile-pre-npm-build",
            f"RUN grep -rlF '{OPENEDX_LOGO_URL}' src node_modules/@edx node_modules/@openedx 2>/dev/null \\\n"
            f"    | xargs -r sed -i 's#{OPENEDX_LOGO_URL}#{LOGO_SERVE_PATH}/open-edx-logo-tag.png#g'\n",
        ),
        (
            "mfe-dockerfile-post-npm-build",
            "RUN ! grep -rqF logos.openedx.org dist\n",
        ),
        (
            "mfe-dockerfile-pre-npm-build-site",
            f"RUN grep -rlF '{OPENEDX_LOGO_URL}' packages src node_modules/@edx node_modules/@openedx 2>/dev/null \\\n"
            f"    | xargs -r sed -i 's#{OPENEDX_LOGO_URL}#{LOGO_SERVE_PATH}/open-edx-logo-tag.png#g'\n",
        ),
        (
            "mfe-dockerfile-post-npm-build-site",
            "RUN ! grep -rqF logos.openedx.org dist\n",
        ),
        (
            "mfe-dockerfile-pre-npm-build-discussions",
            "RUN sed -i 's#https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-mml-chtml.js"
            f"#{MATHJAX3_SCRIPT}#' public/index.html \\\n"
            "    && ! grep -q cdn.jsdelivr.net public/index.html\n",
        ),
        (
            "mfe-dockerfile-pre-npm-build-ora-grading",
            "RUN grep -rlF cdnjs.cloudflare.com/ajax/libs/mathjax/3 node_modules/better-react-mathjax \\\n"
            "    | xargs -r sed -i 's#https://cdnjs.cloudflare.com/ajax/libs/mathjax/3[0-9.]*/es5/tex-mml-chtml.js"
            f"#{MATHJAX3_SCRIPT}#g' \\\n"
            "    && ! grep -rqF cdnjs.cloudflare.com/ajax/libs/mathjax/3 node_modules/better-react-mathjax\n",
        ),
        # The Studio HTML editor's TinyMCE frame @imported Open Sans from Google Fonts.
        (
            "mfe-dockerfile-pre-npm-build-authoring",
            """RUN sed -i 's#@import url("https://fonts.googleapis.com/css2?family=Open+Sans[^"]*");##' \\
    src/editors/data/constants/tinyMCEStyles.js \\
    && ! grep -q fonts.googleapis.com src/editors/data/constants/tinyMCEStyles.js
""",
        ),
        (
            "mfe-caddyfile",
            """@indigo_brand path /indigo-brand/*
handle @indigo_brand {
    root * /openedx/dist
    header Cache-Control "public, max-age=31536000, immutable"
    file_server
}
""",
        ),
    ]
)

hooks.Filters.ENV_PATCHES.add_item(
    (
        "mfe-lms-common-settings",
        """
MFE_CONFIG["PARAGON_THEME_URLS"] = {{ PARAGON_THEME_URLS }}
FRONTEND_SITE_CONFIG.setdefault("commonAppConfig", {})
FRONTEND_SITE_CONFIG["theme"] = """
        + json.dumps(frontend_base_theme)
        + """
FRONTEND_SITE_CONFIG["commonAppConfig"]["PARAGON_THEME_URLS"] = {{ PARAGON_THEME_URLS }}
FRONTEND_SITE_CONFIG["commonAppConfig"][
    "INDIGO_ENABLE_DARK_TOGGLE"
] = {{ INDIGO_ENABLE_DARK_TOGGLE }}
FRONTEND_SITE_CONFIG["commonAppConfig"][
    "INDIGO_FOOTER_NAV_LINKS"
] = {{ INDIGO_FOOTER_NAV_LINKS }}
FRONTEND_SITE_CONFIG["commonAppConfig"][
    "INDIGO_ENABLE_DYNAMIC_THEME"
] = {{ INDIGO_ENABLE_DYNAMIC_THEME }}
""",
    )
)


@MFE_APPS.add()  # type: ignore
def _add_themed_logo(
    mfes: dict[str, MFE_ATTRS_TYPE],
) -> dict[str, MFE_ATTRS_TYPE]:
    for mfe in mfes:
        PLUGIN_SLOTS.add_item((str(mfe), *INDIGO_LOGO_SLOT))

    return mfes


PLUGIN_SLOTS.add_items(
    [
        (
            "catalog",
            "org.openedx.frontend.catalog.home_page.course_card",
            """
        {
            op: PLUGIN_OPERATIONS.Hide,
            widgetId: 'default_contents',
        }
        """,
        ),
        (
            "catalog",
            "org.openedx.frontend.catalog.home_page.course_card",
            """
        {
            op: PLUGIN_OPERATIONS.Insert,
            widget: {
                id: 'indigo-catalog-home-course-card',
                type: DIRECT_PLUGIN,
                RenderWidget: (props) => (
                  <CourseCard {...props} />
                ),
            },
        },
        """,
        ),
        (
            "catalog",
            "org.openedx.frontend.catalog.course_catalog_page.data_table.course_card",
            """
        {
            op: PLUGIN_OPERATIONS.Hide,
            widgetId: 'default_contents',
        }
        """,
        ),
        (
            "catalog",
            "org.openedx.frontend.catalog.course_catalog_page.data_table.course_card",
            """
        {
            op: PLUGIN_OPERATIONS.Insert,
            widget: {
                id: 'indigo-catalog-course-card',
                type: DIRECT_PLUGIN,
                RenderWidget: (props) => (
                  <CourseCard {...props} />
                ),
            },
        },
        """,
        ),
    ]
)


################# Local brand-openedx for development


def _indigo_brand_path(path: str) -> str:
    """Resolve INDIGO_BRAND_OPENEDX_PATH to an absolute brand-openedx checkout path."""
    resolved = os.path.abspath(os.path.expanduser(str(path)))
    if not os.path.isfile(os.path.join(resolved, "package.json")):
        raise exceptions.TutorError(
            f"INDIGO_BRAND_OPENEDX_PATH={path!r} does not point to a brand-openedx "
            "checkout (no package.json found). Set it to the absolute path of your "
            "local brand-openedx clone, or unset it with:\n\n"
            "    tutor config save --unset INDIGO_BRAND_OPENEDX_PATH"
        )
    return resolved


hooks.Filters.ENV_TEMPLATE_FILTERS.add_item(("indigo_brand_path", _indigo_brand_path))

hooks.Filters.ENV_PATCHES.add_item(
    (
        "local-docker-compose-dev-services",
        """
{%- if INDIGO_BRAND_OPENEDX_PATH %}
indigo-brand:
    image: "{{ INDIGO_BRAND_OPENEDX_DEV_DOCKER_IMAGE }}"
    working_dir: /openedx/brand-openedx
    command:
        - sh
        - -c
        - |
          set -e
          npm install --no-audit --no-fund
          mkdir -p dist /tmp/indigo-no-themes
          # Unlike "make build", keep dist/ so that the CSS is served while rebuilding
          FULL_BUILD="npm run build-tokens && npm run build-scss"
          # core.css only, for SCSS changes
          CORE_BUILD="npx paragon build-scss --corePath ./paragon/core.scss \\
            --themesPath /tmp/indigo-no-themes"
          if [ -f dist/theme-urls.json ]; then
            sh -c "$$FULL_BUILD" &
          else
            sh -c "$$FULL_BUILD"
          fi
          npx nodemon --legacy-watch --on-change-only --watch paragon --watch themes \\
            --ignore 'paragon/build/**' --ignore 'paragon/tokens/**' \\
            --ext scss,css --exec "$$CORE_BUILD" &
          npx nodemon --legacy-watch --on-change-only --watch paragon/tokens \\
            --ext json --exec "$$FULL_BUILD" &
          exec npx paragon serve-theme-css -h 0.0.0.0 \\
            -p {{ INDIGO_BRAND_OPENEDX_DEV_PORT }}
    ports:
        - "{{ INDIGO_BRAND_OPENEDX_DEV_PORT }}:{{ INDIGO_BRAND_OPENEDX_DEV_PORT }}"
    volumes:
        - "{{ INDIGO_BRAND_OPENEDX_PATH|indigo_brand_path }}:/openedx/brand-openedx"
        # Don't use the host's node_modules
        - /openedx/brand-openedx/node_modules
    restart: unless-stopped
{%- endif %}
""",
    )
)

# Low priority: override the theme URLs set by tutor-mfe and other plugins
hooks.Filters.ENV_PATCHES.add_item(
    (
        "openedx-lms-development-settings",
        """
{%- if INDIGO_BRAND_OPENEDX_PATH %}
_INDIGO_BRAND_URL = "http://localhost:{{ INDIGO_BRAND_OPENEDX_DEV_PORT }}"
# Same structure as the production theme URLs, served from the local service
MFE_CONFIG["PARAGON_THEME_URLS"] = {
    "core": {"urls": {"brandOverride": f"{_INDIGO_BRAND_URL}/core.css"}},
    "variants": {
        variant: {"urls": {"brandOverride": f"{_INDIGO_BRAND_URL}/{variant}.css"}}
        for variant in ("light", "dark")
    },
}
FRONTEND_SITE_CONFIG.setdefault("commonAppConfig", {})
FRONTEND_SITE_CONFIG["commonAppConfig"]["PARAGON_THEME_URLS"] = MFE_CONFIG[
    "PARAGON_THEME_URLS"
]
FRONTEND_SITE_CONFIG["theme"] = {
    "core": {"url": f"{_INDIGO_BRAND_URL}/core.css"},
    "defaults": {"light": "light", "dark": "dark"},
    "variants": {
        variant: {"url": f"{_INDIGO_BRAND_URL}/{variant}.css"}
        for variant in ("light", "dark")
    },
}
{%- endif %}
""",
    ),
    priority=hooks.priorities.LOW,
)


# OST2: MFE build-time customizations (sed/printf edits of MFE sources), kept in
# their own module so this file stays close to upstream.
from . import ost2_mfe_patches  # noqa: E402,F401
