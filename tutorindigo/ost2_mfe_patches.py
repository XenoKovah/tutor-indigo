"""
OST2 build-time edits of the MFEs styled by Indigo.

Each patch edits MFE source or node_modules files during the mfe image build. Every
edit is guarded by a grep so the build fails loudly if upstream reshapes the code.
"""
from tutor import hooks


for _plain_header_mfe in ("account", "profile"):
    hooks.Filters.ENV_PATCHES.add_item(
        (
            "mfe-dockerfile-post-npm-install-" + _plain_header_mfe,
            r"""
RUN grep -qF "defaultMessage: 'Courses'," node_modules/@edx/frontend-component-header/dist/Header.messages.js \
 && grep -qxF "    content: intl.formatMessage(messages['header.links.courses'])" node_modules/@edx/frontend-component-header/dist/Header.js \
 && sed -i "s/defaultMessage: 'Courses',/defaultMessage: 'My Enrolled Courses',/" node_modules/@edx/frontend-component-header/dist/Header.messages.js \
 && sed -i "s#^    content: intl.formatMessage(messages\['header.links.courses'\])\$#    content: intl.formatMessage(messages['header.links.courses'])\n  }, {\n    type: 'item',\n    href: \"\".concat(config.LMS_BASE_URL, \"/courses\"),\n    content: 'Discover New Courses'#" node_modules/@edx/frontend-component-header/dist/Header.js
""",
        )
    )


# OST2: Learning MFE "Enroll now" (EnrollmentAlert / PrivateCourseAlert) -> when the LMS
# enrollment API refuses because the learner has too many 0%-complete enrollments (see the
# ost2_unstarted_enrollment_guard tutor plugin), it answers 403 with JSON ost2_redirect;
# follow that URL instead of failing silently. The never-resolving promise keeps the
# spinner up until the browser navigates away.
hooks.Filters.ENV_PATCHES.add_item(
    (
        "mfe-dockerfile-pre-npm-build-learning",
        """
RUN grep -qF "const { data } = await getAuthenticatedHttpClient().post(url, { course_details: { course_id: courseId } });" src/alerts/enrollment-alert/data/api.js \\
 && sed -i "s#const { data } = await getAuthenticatedHttpClient().post(url, { course_details: { course_id: courseId } });#const { data } = await getAuthenticatedHttpClient().post(url, { course_details: { course_id: courseId } }).catch((e) => { const r = e \\&\\& e.response \\&\\& e.response.data \\&\\& e.response.data.ost2_redirect; if (r) { global.location.assign(r); return new Promise(() => {}); } throw e; });#" src/alerts/enrollment-alert/data/api.js
""",
    )
)


# OST2: reword the authn hero lead-in "Start learning" -> "Level up your
# skills" (keeps "with {siteName}"). Source string in default-layout/
# messages.js, so it runs at the pre-npm-build anchor (src/ is COPY'd in just
# before this; post-npm-install is too early). Guarded so the build fails
# loudly if the string moves.
hooks.Filters.ENV_PATCHES.add_item(
    (
        "mfe-dockerfile-pre-npm-build-authn",
        """
RUN grep -qF "defaultMessage: 'Start learning'" src/base-container/components/default-layout/messages.js \\
 && sed -i "s#defaultMessage: 'Start learning'#defaultMessage: 'Level up your skills'#" src/base-container/components/default-layout/messages.js
""",
    )
)


# The license removal must run at the pre-npm-build anchor: post-npm-install
# executes in a layer that only has package.json/package-lock + node_modules
# (the app's src/ tree is COPY'd in afterwards, just before this anchor).
hooks.Filters.ENV_PATCHES.add_item(
    (
        "mfe-dockerfile-pre-npm-build-learning",
        """
RUN grep -qF "<CourseLicense license={license || undefined} />" src/courseware/course/sequence/Sequence.jsx \\
 && sed -i 's#<CourseLicense license={license || undefined} />##' src/courseware/course/sequence/Sequence.jsx
""",
    )
)


# OST2: drop the "Dates" tab from the learning header's course tab bar
# (Course / Progress / Dates / Discussion). The tab list is normalized in
# course-home/data/api.js, which maps the LMS tab metadata into the array
# CourseTabsNavigation.jsx renders. We inject a `.filter(...)` ahead of that
# `.map(...)` to discard the dates tab by its API id (`tab.tabId === 'dates'`,
# the camelCased `tab_id`). Runs at the pre-npm-build anchor so the app's src/
# tree is present; grep-guarded on the exact map opener so the build fails
# loudly if upstream reshapes the normalizer.
hooks.Filters.ENV_PATCHES.add_item(
    (
        "mfe-dockerfile-pre-npm-build-learning",
        """
RUN grep -qF "tabs: data.tabs.map(tab => ({" src/course-home/data/api.js \\
 && sed -i "s|tabs: data.tabs.map(tab => ({|tabs: data.tabs.filter(tab => tab.tabId !== 'dates').map(tab => ({|" src/course-home/data/api.js
""",
    )
)


# OST2: remove the "Begin your course today / Start course" (and the matching
# "Resume course") outline card. The course-home OutlineTab mounts
# <StartOrResumeCourseCard /> at the top of the outline; the component renders a
# single Card whose title is messages.startBlurb ("Begin your course today") or
# messages.resumeBlurb and whose button is messages.start ("Start course") /
# messages.resume. It is the ONLY mount of that component (grep-confirmed in
# release/teak) and "Begin your course today" comes from nowhere else, so seding
# out the JSX mount removes the card everywhere it appears (course outline /
# home). Mirrors the CourseLicense removal: the now-unused
# `import StartOrResumeCourseCard` is left in place because the build is
# `fedx-scripts webpack` (no eslint gate), exactly as CourseLicense leaves its
# import. Runs at the pre-npm-build anchor so the app's src/ tree is present;
# grep-guarded on the exact mount token so the build fails loudly if upstream
# renames or restructures it.
hooks.Filters.ENV_PATCHES.add_item(
    (
        "mfe-dockerfile-pre-npm-build-learning",
        """
RUN grep -qF "<StartOrResumeCourseCard />" src/course-home/outline-tab/OutlineTab.jsx \\
 && sed -i 's#<StartOrResumeCourseCard />##' src/course-home/outline-tab/OutlineTab.jsx
""",
    )
)


# OST2: remove the "Related links" sidebar box from the course Progress page.
# ProgressTab.jsx mounts <ProgressTabRelatedLinksSlot /> in the right-hand side
# panel; that slot's sole content is <RelatedLinks />, which renders the
# "Related links" card (an <h3>Related links</h3> over a "Course outline /
# A birds-eye view of your course content." link, plus an optional Dates link).
# It is the ONLY mount of that slot in release/teak (grep-confirmed: one import,
# one use at ProgressTab.jsx:42), so seding out the JSX mount removes the box
# entirely. Mirrors the CourseLicense / StartOrResumeCourseCard removals: the
# now-unused `import ProgressTabRelatedLinksSlot` is left in place because the
# build is `fedx-scripts webpack` (no eslint gate). Runs at the pre-npm-build
# anchor so the app's src/ tree is present; grep-guarded on the exact mount
# token so the build fails loudly if upstream renames/restructures the slot.
hooks.Filters.ENV_PATCHES.add_item(
    (
        "mfe-dockerfile-pre-npm-build-learning",
        """
RUN grep -qF "<ProgressTabRelatedLinksSlot />" src/course-home/progress-tab/ProgressTab.jsx \\
 && sed -i 's#<ProgressTabRelatedLinksSlot />##' src/course-home/progress-tab/ProgressTab.jsx
""",
    )
)


# OST2: change the Progress page detailed-grades section toggles from a
# down/up caret to a disclosure triangle: RIGHT (toward the title) when
# collapsed, DOWN when expanded. SubsectionTitleCell.jsx renders the toggle as
# two mutually-exclusive Paragon <Collapsible.Visible> children inside the
# .collapsible-trigger - `whenClosed` shows <Icon src={ArrowDropDown} /> (the
# down triangle) and `whenOpen` shows <Icon src={ArrowDropUp} /> (the up
# triangle). Paragon's Collapsible.Visible MOUNTS/UNMOUNTS its child on
# open/close (it returns the child or null, with no persistent open/closed
# wrapper class - confirmed in the deployed bundle), so a CSS `transform:
# rotate(...)` keyed on a state class cannot work; the robust fix is to swap the
# icons in source. Repoint `whenClosed` to ArrowRight (Paragon's filled
# right-pointing triangle, path `M10 17l5-5l-5-5v10z`, already bundled in the
# deployed app) and `whenOpen` to ArrowDropDown (down), and add ArrowRight to
# the icon import. ArrowDropDown/ArrowDropUp are used ONLY here in the progress
# tab (grep-confirmed), so the swap is fully scoped. Runs at the pre-npm-build
# anchor (src/ present); each sed is grep-guarded on its exact target line so
# the build fails loudly if upstream rewords the toggle or the import.
hooks.Filters.ENV_PATCHES.add_item(
    (
        "mfe-dockerfile-pre-npm-build-learning",
        """
RUN F=src/course-home/progress-tab/grades/detailed-grades/SubsectionTitleCell.jsx; \\
 grep -qF '<Collapsible.Visible whenClosed><Icon src={ArrowDropDown} /></Collapsible.Visible>' "$F" \\
 && grep -qF '<Collapsible.Visible whenOpen><Icon src={ArrowDropUp} /></Collapsible.Visible>' "$F" \\
 && grep -qF '  ArrowDropDown,' "$F" \\
 && sed -i 's#<Collapsible.Visible whenOpen><Icon src={ArrowDropUp} /></Collapsible.Visible>#<Collapsible.Visible whenOpen><Icon src={ArrowDropDown} /></Collapsible.Visible>#' "$F" \\
 && sed -i 's#<Collapsible.Visible whenClosed><Icon src={ArrowDropDown} /></Collapsible.Visible>#<Collapsible.Visible whenClosed><Icon src={ArrowRight} /></Collapsible.Visible>#' "$F" \\
 && sed -i 's#  ArrowDropDown,#  ArrowDropDown,\\n  ArrowRight,#' "$F"
""",
    )
)


# OST2 dark-mode fix: the course-home "Updates"/"Handouts" panels render inside
# LmsHtmlFragment IFRAMEs (srcDoc loading the legacy lms-main.css with a white
# body), which parent-document CSS cannot reach. Inject a tiny <script> into the
# srcDoc <head> (right after the LmsHtmlFragment.css <link>) that makes each such
# iframe the sole owner of one id-keyed `<style id="ost2-iframe-dark">`:
#  - on load it adds the style if the parent MFE page is dark. Verawood marks that
#    with `data-paragon-theme-variant="dark"` on the parent <html> (set from the
#    stored choice or the OS preference); the srcDoc frame is same-origin with it;
#  - it listens for window 'message' {indigo-toggle-dark: 'dark'|'light'}, which
#    indigo's notifyThemeVariantIframes() posts to every iframe, and adds/removes
#    that same style.
# AddDarkTheme uses the same id, so there is never more than one dark style per
# iframe. The script is one line, uses only double-quoted JS strings (no single
# quotes, so the single-quoted sed needs no escapes), has no backticks, `${...}`,
# `{#`, `{{` or `{%` (safe inside the JSX template literal and through Jinja), and
# its `&&` is escaped `\\&` so sed does not expand `&`. Runs at the pre-npm-build
# anchor (src/ present), grep-guarded on the unique LmsHtmlFragment.css <link>.
hooks.Filters.ENV_PATCHES.add_item(
    (
        "mfe-dockerfile-pre-npm-build-learning",
        """
RUN grep -qF '/static/LmsHtmlFragment.css">' src/course-home/outline-tab/LmsHtmlFragment.jsx \\
 && sed -i 's|/static/LmsHtmlFragment.css">|/static/LmsHtmlFragment.css"><script>(function(){var I="ost2-iframe-dark";var C="body{background:#0D0D0E;color:#F8F8F8;}h1,h2,h3,h4,h5,h6,p,li,span,div,td,th,dt,dd,label,blockquote,figcaption{color:#F8F8F8 !important;}a,a *{color:#AEC7F6 !important;}a:hover{color:#d3d3d3 !important;}.forum-nav-refine-bar,.forum-nav-sort-control,.forum-nav-thread-list,.forum-nav,.forum-nav-load-more{background-color:#0D0D0E !important;}.forum-nav-refine-bar,.forum-nav-refine-bar *,.forum-nav-sort-control,.forum-nav-sort-control select,.forum-nav-load-more a{color:#F8F8F8 !important;}table th,table thead th{background-color:#292A2C !important;}.done_unmark,.done_mark{background-color:#292A2C !important;}";function ap(on){var e=document.getElementById(I);if(on){if(!e){e=document.createElement("style");e.id=I;e.textContent=C;document.head.appendChild(e);}}else if(e){e.remove();}}ap(window.parent.document.documentElement.getAttribute("data-paragon-theme-variant")==="dark");window.addEventListener("message",function(ev){var d=ev.data\\&\\&ev.data["indigo-toggle-dark"];if(d==="dark"){ap(true);}else if(d==="light"){ap(false);}});})();</script>|' src/course-home/outline-tab/LmsHtmlFragment.jsx
""",
    )
)


# OST2: the learner-dashboard header says "My Enrolled Courses" / "Discover New Courses",
# matching the legacy LMS header. On Teak this lived in the learner-dashboard fork
# (ost2_learner_dashboard_mfe_fork), which is not built on Verawood.
hooks.Filters.ENV_PATCHES.add_item(
    (
        "mfe-dockerfile-pre-npm-build-learner-dashboard",
        """
RUN F=src/containers/LearnerDashboardHeader/messages.js; \\
 grep -qF "defaultMessage: 'Courses'," "$F" \\
 && grep -qF "defaultMessage: 'Discover New'," "$F" \\
 && sed -i "s/defaultMessage: 'Courses',/defaultMessage: 'My Enrolled Courses',/; s/defaultMessage: 'Discover New',/defaultMessage: 'Discover New Courses',/" "$F"
""",
    )
)
