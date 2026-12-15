// OST2: dark-mode contrast repair for course-authored content.
// Course HTML often carries colours picked for a white page: text pasted from a
// web page or word processor arrives with inline `color: #000000` / `#333333`
// (and the like), and an inline style beats every theme rule, so in dark mode
// that text sat black on the dark unit (reported 2026-12-15, RE3201 "VM Setup").
// The xblock dark rules can only recolour by tag, and a blanket !important
// override would also wipe intentional colours (red warnings, highlights), so
// this script measures instead. While the page is dark (`body.indigo-dark-theme`,
// set by dark-theme.js in the LMS and by studio-preview-dark.js in the Studio
// unit preview) it checks every piece of course-content text against the
// background actually behind it. Where contrast is under WCAG AA (4.5:1) it
// marks the element `data-ost2-contrast` with a replacement in
// `--ost2-contrast-color`: black/grey text takes the theme's own text colour,
// coloured text keeps its hue and is lightened (or darkened, on an authored
// light background) just enough. The `.indigo-dark-theme [data-ost2-contrast]`
// rule in xblock/_xblock.scss applies it, so light mode keeps the authored
// colours. Content rendered later (problem submit, preview refresh) is rescanned.
(function() {
    'use strict';
    {% if INDIGO_ENABLE_DARK_TOGGLE %}
    var DARK_CLASS = 'indigo-dark-theme';
    var MARK = 'data-ost2-contrast';
    var MIN_RATIO = 4.5;
    // HTML, About/CourseInfo/static-tab, problem and Markdown content.
    var CONTENT = '.xmodule_HtmlBlock, .xmodule_AboutBlock, .xmodule_CourseInfoBlock, ' +
        '.xmodule_StaticTabBlock, .xmodule_ProblemBlock, .markdown_xblock';
    var SKIP = 'svg, canvas, video, audio, iframe, object, script, style, noscript, textarea, select';
    // MathJax draws with ::before/SVG, so it has no text nodes of its own.
    var MATH = 'mjx-container, .MathJax';
    // Below this chroma (0-255) a colour reads as black/white/grey.
    var NEUTRAL_CHROMA = 40;

    // [r, g, b, a] from a computed `rgb()/rgba()` or a `#rgb/#rrggbb` value.
    function parseColor(value) {
        value = (value || '').trim();
        var hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
        if (hex) {
            var h = hex[1].length === 3 ? hex[1].replace(/(.)/g, '$1$1') : hex[1];
            return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16), 1];
        }
        var fn = /^rgba?\(([^)]*)\)$/.exec(value);
        if (!fn) {
            return null;
        }
        var parts = fn[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);
        if (parts.length < 3 || parts.some(isNaN)) {
            return null;
        }
        return [parts[0], parts[1], parts[2], parts.length > 3 ? parts[3] : 1];
    }

    function luminance(rgb) {
        var c = rgb.slice(0, 3).map(function(v) {
            v /= 255;
            return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    }

    function contrast(a, b) {
        var la = luminance(a);
        var lb = luminance(b);
        return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    }

    // `top` painted over the opaque colour `under`.
    function composite(top, under) {
        var a = top[3];
        return [0, 1, 2].map(function(i) {
            return top[i] * a + under[i] * (1 - a);
        }).concat(1);
    }

    function toHsl(rgb) {
        var r = rgb[0] / 255, g = rgb[1] / 255, b = rgb[2] / 255;
        var max = Math.max(r, g, b), min = Math.min(r, g, b);
        var l = (max + min) / 2, d = max - min, h = 0, s = 0;
        if (d) {
            s = d / (1 - Math.abs(2 * l - 1));
            h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
        }
        return [(h * 60 + 360) % 360, s, l];
    }

    function fromHsl(h, s, l) {
        var c = (1 - Math.abs(2 * l - 1)) * s;
        var x = c * (1 - Math.abs((h / 60) % 2 - 1));
        var m = l - c / 2;
        var rgb = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] :
            h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
        return rgb.map(function(v) {
            return Math.round((v + m) * 255);
        }).concat(1);
    }

    // The theme's light text and dark ink, from xblock/_xblock.scss. null (do
    // nothing) when the stylesheet that would apply the mark is not loaded.
    function readPalette() {
        var style = getComputedStyle(document.body);
        var light = parseColor(style.getPropertyValue('--ost2-contrast-light'));
        var dark = parseColor(style.getPropertyValue('--ost2-contrast-dark'));
        return light && dark ? { light: light, dark: dark } : null;
    }

    // The opaque colour behind `el`: its own and its ancestors' backgrounds,
    // composited, falling back to the dark page colour (the unit iframe is
    // transparent over the MFE). null under a background image, where the
    // colour behind the text is unknown.
    function backgroundOf(el, palette, cache) {
        if (!el) {
            return palette.dark;
        }
        if (cache.has(el)) {
            return cache.get(el);
        }
        var style = getComputedStyle(el);
        var own = parseColor(style.backgroundColor);
        var result;
        if (style.backgroundImage !== 'none') {
            result = null;
        } else if (own && own[3] >= 1) {
            result = own;
        } else {
            var under = backgroundOf(el.parentElement, palette, cache);
            result = under && own && own[3] > 0 ? composite(own, under) : under;
        }
        cache.set(el, result);
        return result;
    }

    // The colour to show instead of `fg` on `bg`: the theme's light text or dark
    // ink for black/white/grey, else the same hue with the smallest lightness
    // change that reaches MIN_RATIO.
    function readableColor(fg, bg, palette) {
        var lighten = luminance(bg) < 0.18;
        if (Math.max(fg[0], fg[1], fg[2]) - Math.min(fg[0], fg[1], fg[2]) < NEUTRAL_CHROMA) {
            return lighten ? palette.light : palette.dark;
        }
        var hsl = toHsl(fg);
        var near = hsl[2];
        var far = lighten ? 1 : 0;
        for (var i = 0; i < 12; i++) {
            var mid = (near + far) / 2;
            if (contrast(fromHsl(hsl[0], hsl[1], mid), bg) >= MIN_RATIO + 0.1) {
                far = mid;
            } else {
                near = mid;
            }
        }
        return fromHsl(hsl[0], hsl[1], far);
    }

    function textElements(root) {
        var found = new Set(root.querySelectorAll(MATH));
        var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (var node = walker.nextNode(); node; node = walker.nextNode()) {
            var el = node.parentElement;
            if (el && /\S/.test(node.nodeValue) && !el.closest(SKIP)) {
                found.add(el);
            }
        }
        return found;
    }

    function repair(root, palette, cache) {
        textElements(root).forEach(function(el) {
            var fg = parseColor(getComputedStyle(el).color);
            var bg = backgroundOf(el, palette, cache);
            if (!fg || !bg || fg[3] < 0.1 || contrast(composite(fg, bg), bg) >= MIN_RATIO) {
                return;
            }
            var fix = readableColor(composite(fg, bg), bg, palette);
            el.style.setProperty('--ost2-contrast-color', 'rgb(' + fix.slice(0, 3).join(', ') + ')');
            el.setAttribute(MARK, '');
        });
    }

    var dark = false;
    var pending = new Set();
    var timer = null;
    var contentObserver = null;

    function flush() {
        timer = null;
        var roots = Array.from(pending);
        pending.clear();
        var palette = dark && readPalette();
        if (!palette) {
            return;
        }
        // Read final colours, not mid-transition ones.
        var guard = document.createElement('style');
        guard.textContent = '*, *::before, *::after { transition: none !important; }';
        document.head.appendChild(guard);
        try {
            var cache = new Map();
            roots.forEach(function(root) {
                if (root.isConnected) {
                    repair(root, palette, cache);
                }
            });
        } finally {
            guard.remove();
        }
    }

    function schedule(roots) {
        roots.forEach(function(root) {
            pending.add(root);
        });
        if (pending.size && !timer) {
            timer = setTimeout(flush, 50);
        }
    }

    function onContentChange(records) {
        var roots = [];
        records.forEach(function(record) {
            var root = record.target.closest && record.target.closest(CONTENT);
            if (root) {
                roots.push(root);
                return;
            }
            record.addedNodes.forEach(function(node) {
                if (node.nodeType === 1) {
                    if (node.matches(CONTENT)) {
                        roots.push(node);
                    }
                    roots.push.apply(roots, node.querySelectorAll(CONTENT));
                }
            });
        });
        schedule(roots);
    }

    function syncTheme() {
        var nowDark = document.body.classList.contains(DARK_CLASS);
        if (nowDark === dark) {
            return;
        }
        dark = nowDark;
        if (dark) {
            contentObserver = new MutationObserver(onContentChange);
            contentObserver.observe(document.body, { childList: true, subtree: true });
            schedule(Array.from(document.querySelectorAll(CONTENT)));
        } else {
            contentObserver.disconnect();
            contentObserver = null;
        }
    }

    function init() {
        new MutationObserver(syncTheme).observe(document.body, { attributes: true, attributeFilter: ['class'] });
        syncTheme();
    }

    if (document.body) {
        init();
    } else {
        document.addEventListener('DOMContentLoaded', init);
    }
    {% endif %}
}());
