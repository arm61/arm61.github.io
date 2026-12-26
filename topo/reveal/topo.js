/* topo.js: helpers for the reveal.js "topo" theme.
 *   - gives every slide the contour background (unless it sets its own)
 *   - wraps slide content in a full-size frame: <h2> title on top, the rest
 *     vertically centred (skip with class="free" on the section)
 *   - numbers <cite data-key="..."> in order of first use as superscripts
 *     and sorts/filters <ol class="bibliography"> to match
 *   - starts Reveal with 1920x1080 settings; slide numbers skip the title
 *   - navigation: arrow keys / on-screen arrows move left-right between
 *     sections and up-down within a vertical stack (nested <section>s)
 *
 * Usage:  Topo.init({ ...any extra Reveal options... });
 *
 * Paths: everything is found relative to this script, not the page, so a
 * talk in another folder can link to a shared copy of the template, e.g.
 *   <script src="../template/reveal/topo.js"></script>
 * Template images can be used from such a page with
 *   <img data-topo-src="figures/thanks.png">   (relative to the template folder)
 */
(function () {
  // reveal/ folder and the template folder above it, as absolute URLs
  const SCRIPT = document.currentScript ? document.currentScript.src : location.href;
  const REVEAL_DIR = new URL("./", SCRIPT).href;
  const TEMPLATE_DIR = new URL("../", REVEAL_DIR).href;
  const asset = (p) => new URL(p, TEMPLATE_DIR).href;

  const BG = asset("figures/background_dim.png");
  const BG_TITLE = asset("figures/background_green.png");

  function resolveTemplateImages(root) {
    root.querySelectorAll("[data-topo-src]").forEach((el) => {
      el.setAttribute("src", asset(el.dataset.topoSrc));
    });
  }

  function setBackgrounds(root) {
    root.querySelectorAll(".slides > section, .slides > section > section").forEach((s) => {
      if (s.querySelector(":scope > section")) return; // vertical stack wrapper
      if (s.hasAttribute("data-background-image") || s.hasAttribute("data-background-color") ||
          s.hasAttribute("data-background")) return;
      s.setAttribute("data-background-image", s.classList.contains("title-slide") ? BG_TITLE : BG);
      s.setAttribute("data-background-size", "cover");
      s.setAttribute("data-background-color", "#000");
    });
  }

  function wrapFrames(root) {
    root.querySelectorAll(".slides > section, .slides > section > section").forEach((s) => {
      if (s.querySelector(":scope > section")) return;
      if (s.classList.contains("free") || s.classList.contains("title-slide")) return;
      if (s.querySelector(":scope > .frame")) return;
      const frame = document.createElement("div");
      frame.className = "frame";
      const body = document.createElement("div");
      body.className = "body";
      const overlays = [];
      Array.from(s.childNodes).forEach((n) => {
        if (n.nodeType === 1 && n.tagName === "H2" && !frame.children.length) {
          frame.appendChild(n);
        } else if (n.nodeType === 1 && (n.classList.contains("keymessage") || n.tagName === "ASIDE")) {
          overlays.push(n); // overlays & speaker notes stay direct children
        } else {
          body.appendChild(n);
        }
      });
      frame.appendChild(body);
      s.insertBefore(frame, s.firstChild);
      overlays.forEach((o) => s.appendChild(o));
    });
  }

  function numberCitations(root) {
    const order = [];
    root.querySelectorAll("cite[data-key]").forEach((c) => {
      const keys = c.dataset.key.split(",").map((k) => k.trim()).filter(Boolean);
      const nums = keys.map((k) => {
        let i = order.indexOf(k);
        if (i < 0) { order.push(k); i = order.length - 1; }
        return i + 1;
      });
      c.innerHTML = "<sup>" + compress(nums) + "</sup>";
    });
    root.querySelectorAll("ol.bibliography").forEach((ol) => {
      const items = Array.from(ol.querySelectorAll(":scope > li[data-key]"));
      items.forEach((li) => li.remove());
      order.forEach((k, i) => {
        const li = items.find((x) => x.dataset.key === k);
        if (li) { li.dataset.n = i + 1; ol.appendChild(li); }
        else console.warn("topo: no bibliography entry for", k);
      });
    });
  }

  // 1,2,3,5 -> "1-3,5"
  function compress(nums) {
    const s = [...new Set(nums)].sort((a, b) => a - b);
    const out = [];
    for (let i = 0; i < s.length; i++) {
      let j = i;
      while (j + 1 < s.length && s[j + 1] === s[j] + 1) j++;
      out.push(j - i >= 2 ? s[i] + "–" + s[j] : j > i ? s[i] + "," + s[j] : String(s[i]));
      i = j;
    }
    return out.join(",");
  }

  window.Topo = {
    asset,          // Topo.asset("figures/x.png") -> URL inside the template
    init(options = {}) {
      const root = document.querySelector(".reveal");
      resolveTemplateImages(root);
      setBackgrounds(root);
      wrapFrames(root);
      numberCitations(root);
      return Reveal.initialize(Object.assign({
        width: 1920,
        height: 1080,
        margin: 0,
        center: false,
        hash: true,
        controls: true,            // on-screen arrows: left/right and up/down
        controlsLayout: "bottom-right",
        controlsBackArrows: "faded",
        progress: true,
        keyboard: true,
        navigationMode: "default", // arrows move through 2D grid; space = next
        transition: "fade",
        transitionSpeed: "fast",
        backgroundTransition: "none",
        // title slide is not counted, as in the beamer theme;
        // vertical slides are numbered 4.1, 4.2, ...
        slideNumber: (slide) => {
          const i = Reveal.getIndices(slide);
          return [i.v ? i.h + "." + i.v : String(i.h)];
        },
        showSlideNumber: "all",
        katex: { local: new URL("lib/katex", REVEAL_DIR).href },
        plugins: [RevealMath.KaTeX, RevealNotes],
      }, options));
    },
  };
})();
