/* topo.js: helpers for the reveal.js "topo" theme.
 *   - gives every slide the contour background (unless it sets its own)
 *   - wraps slide content in a full-size frame: <h2> title on top, the rest
 *     vertically centred (skip with class="free" on the section)
 *   - numbers <cite data-key="..."> in order of first use as superscripts
 *     and builds/sorts <ol class="bibliography"> to match (entries never
 *     cited are dropped). Entries can be written by hand as
 *     <li data-key="...">, or generated from BibTeX (phys style) by
 *       <ol class="bibliography" data-bib="references.bib"></ol>
 *     (needs the page served over http(s): browsers block reading local
 *     files from a double-clicked page), and/or by pasting BibTeX into
 *       <script type="text/x-bibtex"> @article{...} </script>
 *     (works anywhere, including file://).
 *     data-bold="A. R. McCluskey" on the <ol> makes that author bold
 *     (as printed: initials + surname; separate several with ";").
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
      ol.querySelectorAll(":scope > li.bib-error").forEach((li) => ol.appendChild(li));
    });
  }

  // ------------------------------------------------------------- BibTeX ---
  // Minimal BibTeX reader + formatter matching biblatex style=phys.

  const MONTHS = { jan: "January", feb: "February", mar: "March", apr: "April", may: "May",
                   jun: "June", jul: "July", aug: "August", sep: "September", oct: "October",
                   nov: "November", dec: "December" };

  function parseBibTeX(src) {
    const entries = {}, strings = Object.assign({}, MONTHS);
    let i = 0;
    while ((i = src.indexOf("@", i)) >= 0) {
      const m = /^@\s*(\w+)\s*([{(])/.exec(src.slice(i));
      if (!m) { i++; continue; }
      const type = m[1].toLowerCase();
      let p = i + m[0].length;
      if (type === "comment" || type === "preamble") { i = p; continue; }
      if (type === "string") {             // @string{name = "value"}
        const sm = /^\s*([\w:.-]+)\s*=\s*(?:\{([^}]*)\}|"([^"]*)")/.exec(src.slice(p));
        if (sm) strings[sm[1].toLowerCase()] = sm[2] !== undefined ? sm[2] : sm[3];
        i = p; continue;
      }
      const close = m[2] === "{" ? "}" : ")";
      const comma = src.indexOf(",", p);
      if (comma < 0) break;
      const key = src.slice(p, comma).trim();
      p = comma + 1;
      const fields = {};
      while (p < src.length) {
        while (p < src.length && /[\s,]/.test(src[p])) p++;
        if (src[p] === close) { p++; break; }
        const fm = /^([\w:.-]+)\s*=\s*/.exec(src.slice(p));
        if (!fm) { p++; continue; }
        const name = fm[1].toLowerCase();
        p += fm[0].length;
        let value = "";
        // value = part ( # part )*
        for (;;) {
          if (src[p] === "{") {
            let depth = 0, q = p;
            for (; q < src.length; q++) {
              if (src[q] === "\\") { q++; continue; }
              if (src[q] === "{") depth++;
              else if (src[q] === "}" && --depth === 0) break;
            }
            value += src.slice(p + 1, q); p = q + 1;
          } else if (src[p] === '"') {
            let depth = 0, q = p + 1;
            for (; q < src.length; q++) {
              if (src[q] === "\\") { q++; continue; }
              if (src[q] === "{") depth++;
              else if (src[q] === "}") depth--;
              else if (src[q] === '"' && depth === 0) break;
            }
            value += src.slice(p + 1, q); p = q + 1;
          } else {
            const wm = /^[^,}\s#)]+/.exec(src.slice(p));
            if (wm) {
              const w = wm[0].toLowerCase();
              value += /^\d+$/.test(wm[0]) ? wm[0] : (w in strings ? strings[w] : wm[0]);
              p += wm[0].length;
            }
          }
          const hm = /^\s*#\s*/.exec(src.slice(p));
          if (hm) p += hm[0].length; else break;
        }
        fields[name] = value.replace(/\s+/g, " ").trim();
      }
      entries[key] = { type, key, fields };
      i = p;
    }
    return entries;
  }

  const ACCENTS = { '"': "̈", "'": "́", "`": "̀", "^": "̂", "~": "̃",
                    "=": "̄", ".": "̇", "u": "̆", "v": "̌", "H": "̋",
                    "c": "̧", "k": "̨", "r": "̊" };
  const SYMBOLS = { o: "ø", O: "Ø", ss: "ß", aa: "å", AA: "Å", ae: "æ", AE: "Æ", oe: "œ",
                    OE: "Œ", l: "ł", L: "Ł", i: "ı", j: "ȷ" };

  function escapeHTML(t) {
    return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  // LaTeX-ish text -> HTML
  function latexToHTML(t) {
    t = escapeHTML(t);
    t = t.replace(/\\href\s*\{[^{}]*\}\s*\{([^{}]*)\}/g, "$1")
         .replace(/\\(url|nolinkurl)\s*\{([^{}]*)\}/g, "$2")
         .replace(/\\(textit|emph|textsl)\s*\{([^{}]*)\}/g, "<i>$2</i>")
         .replace(/\\textbf\s*\{([^{}]*)\}/g, "<b>$1</b>")
         .replace(/\\(textsc|textrm|textsf|texttt|mbox|text)\s*\{([^{}]*)\}/g, "$2")
         .replace(/\\([`'^"~=.])\s*\{?\s*\\?([A-Za-z])\s*\}?/g, (m, a, c) => (c === "i" ? "i" : c) + ACCENTS[a])
         .replace(/\\([uvHckr])\s*\{\s*\\?([A-Za-z])\s*\}/g, (m, a, c) => c + ACCENTS[a])
         .replace(/\\(ss|aa|AA|ae|AE|oe|OE|o|O|l|L)(?![A-Za-z])\s*/g, (m, c) => SYMBOLS[c])
         .replace(/\\&amp;/g, "&amp;").replace(/\\([%$_#])/g, "$1")
         .replace(/---/g, "—").replace(/--/g, "–")
         .replace(/~/g, " ").replace(/``|''/g, "”")
         .replace(/\$([^$]*)\$/g, "$1")
         .replace(/[{}]/g, "");
    return t.normalize("NFC");
  }

  // Lower-case everything outside braces except the very first letter
  function sentenceCase(t) {
    let out = "", depth = 0, first = true;
    for (let k = 0; k < t.length; k++) {
      const c = t[k];
      if (c === "\\") { // keep commands intact
        const m = /^\\([A-Za-z]+|.)/.exec(t.slice(k));
        out += m[0]; k += m[0].length - 1; continue;
      }
      if (c === "{") depth++;
      else if (c === "}") depth--;
      if (depth === 0 && /\p{L}/u.test(c)) { out += first ? c : c.toLowerCase(); first = false; }
      else { if (depth > 0 && /\p{L}/u.test(c)) first = false; out += c; }
    }
    return out;
  }

  // Split at top-level occurrences of a regex separator
  function splitTop(t, re) {
    const parts = []; let depth = 0, last = 0;
    for (let k = 0; k < t.length; k++) {
      if (t[k] === "{") depth++;
      else if (t[k] === "}") depth--;
      else if (depth === 0) {
        const m = re.exec(t.slice(k));
        if (m && m.index === 0) { parts.push(t.slice(last, k)); k += m[0].length - 1; last = k + 1; }
      }
    }
    parts.push(t.slice(last));
    return parts.map((x) => x.trim()).filter(Boolean);
  }

  function initials(first) {
    return splitTop(first, /\s+/).map((w) => {
      if (/^\{.*\}$/.test(w)) return w;                 // protected
      return w.split("-").map((h) => {
        const plain = latexToHTML(h);
        const c = plain.match(/\p{L}/u);
        return c ? c[0].toUpperCase() + "." : h;
      }).join("-");
    }).join(" ");
  }

  function formatName(n) {
    if (/^\{.*\}$/.test(n)) return latexToHTML(n);     // {Organisation Name}
    const parts = splitTop(n, /\s*,\s*/);
    let first = "", last = "", jr = "";
    if (parts.length === 1) {
      const words = splitTop(n, /\s+/);
      let k = words.length - 1;                          // "von" words join the surname
      while (k > 1 && /^[a-z]/.test(words[k - 1])) k--;
      last = words.slice(k).join(" "); first = words.slice(0, k).join(" ");
    } else if (parts.length === 2) { [last, first] = parts; }
    else { [last, jr, first] = parts; }
    const f = first ? initials(first) + " " : "";
    return f + latexToHTML(last) + (jr ? ", " + latexToHTML(jr) : "");
  }

  // bold: names to embolden, as they are printed, e.g. ["A. R. McCluskey"]
  function formatAuthors(a, max = 10, bold = []) {
    const plain = (h) => h.replace(/<[^>]*>/g, "").replace(/\u00a0/g, " ").trim();
    const want = bold.map((b) => b.replace(/\u00a0/g, " ").trim());
    const fmt = (n) => { const h = formatName(n); return want.includes(plain(h)) ? "<b>" + h + "</b>" : h; };
    if (!a) return "";
    let names = splitTop(a, /\s+and\s+/i);
    const others = names[names.length - 1] === "others";
    if (others) names.pop();
    if (names.length > max) { names = names.slice(0, 1); return fmt(names[0]) + " <i>et al.</i>"; }
    const f = names.map(fmt);
    if (others) return f.join(", ") + " <i>et al.</i>";
    if (f.length === 1) return f[0];
    if (f.length === 2) return f[0] + " and " + f[1];
    return f.slice(0, -1).join(", ") + ", and " + f[f.length - 1];
  }

  function formatEntry(e, bold = []) {
    const F = e.fields, H = (k) => (F[k] ? latexToHTML(F[k]) : "");
    const authors = formatAuthors(F.author || F.editor, 10, bold);
    // article-like titles in sentence case (as biblatex-phys); book titles as written
    const title = F.title ? latexToHTML(e.type === "book" ? F.title : sentenceCase(F.title)) : "";
    const year = H("year") || (F.date ? F.date.slice(0, 4) : "");
    const pages = H("pages").replace(/-+/g, "–");
    const bits = [];
    const parens = (...xs) => "(" + xs.filter(Boolean).join(", ") + ")";
    switch (e.type) {
      case "book":
        bits.push(authors, "<i>" + title + "</i> " + parens(H("publisher"), H("address"), year));
        break;
      case "inproceedings": case "incollection": case "inbook":
        bits.push(authors, "“" + title + "”",
          "in <span class=\"journal\">" + H("booktitle") + "</span>" +
          (pages ? ", " + pages : "") + " " + parens(H("publisher"), year));
        break;
      case "phdthesis": case "mastersthesis": case "thesis":
        bits.push(authors, "“" + title + "”",
          (e.type === "mastersthesis" ? "Master's thesis" : "PhD thesis") + " " + parens(H("school") || H("institution"), year));
        break;
      case "article":
        bits.push(authors, "“" + title + "”",
          "<span class=\"journal\">" + (H("journal") || H("journaltitle")) + "</span>" +
          (F.volume ? " <b>" + H("volume") + "</b>" : "") +
          (pages ? ", " + pages : "") + " " + parens(year));
        break;
      default: // misc, online, techreport, unpublished, ...
        bits.push(authors, "“" + title + "”",
          [H("howpublished") || H("institution") || H("publisher"), H("note")].filter(Boolean).join(", ") +
          " " + parens(year));
    }
    let html = bits.filter(Boolean).join(", ").replace(/\s+\(\)/g, "") + ".";
    if (F.doi) {
      const doi = F.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, "");
      html += ' <a class="doi" href="https://doi.org/' + encodeURI(doi) + '">doi: ' + escapeHTML(doi) + "</a>";
    } else if (F.url) {
      html += ' <a class="doi" href="' + encodeURI(F.url) + '">' + escapeHTML(F.url) + "</a>";
    }
    return html;
  }

  // Collect BibTeX from <script type="text/x-bibtex"> blocks and data-bib files
  async function loadBibliography(root) {
    const entries = {};
    document.querySelectorAll('script[type="text/x-bibtex"]').forEach((sc) => {
      Object.assign(entries, parseBibTeX(sc.textContent));
    });
    const lists = Array.from(root.querySelectorAll("ol.bibliography[data-bib]"));
    for (const ol of lists) {
      for (const url of ol.dataset.bib.split(",").map((x) => x.trim()).filter(Boolean)) {
        try {
          const r = await fetch(url);
          if (!r.ok) throw new Error(r.status + " " + r.statusText);
          Object.assign(entries, parseBibTeX(await r.text()));
        } catch (err) {
          console.warn("topo: could not load", url, err);
          const li = document.createElement("li");
          li.className = "bib-error";
          li.textContent = "Could not load " + url +
            (location.protocol === "file:"
              ? " (browsers block this for a double-clicked page: serve it over http, or paste the BibTeX into a <script type=\"text/x-bibtex\"> block)."
              : ".");
          ol.appendChild(li);
        }
      }
    }
    // turn entries into <li data-key> items (hand-written items take priority)
    root.querySelectorAll("ol.bibliography").forEach((ol) => {
      // <ol class="bibliography" data-bold="A. R. McCluskey; T. Snow">
      const bold = (ol.dataset.bold || "").split(";").map((x) => x.trim()).filter(Boolean);
      const have = new Set(Array.from(ol.querySelectorAll(":scope > li[data-key]")).map((li) => li.dataset.key));
      Object.values(entries).forEach((e) => {
        if (have.has(e.key)) return;
        const li = document.createElement("li");
        li.dataset.key = e.key;
        li.innerHTML = formatEntry(e, bold);
        ol.appendChild(li);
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
    parseBibTeX,    // exposed for debugging / reuse
    formatEntry,
    async init(options = {}) {
      const root = document.querySelector(".reveal");
      resolveTemplateImages(root);
      setBackgrounds(root);
      wrapFrames(root);
      await loadBibliography(root);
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
