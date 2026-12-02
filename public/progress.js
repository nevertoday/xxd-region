// 读者的学习记录和几样跟着它走的交互：侧栏的「做完了」、检查点勾完后的「下一步」按钮、
// 首页按钮「接着上次」、清掉记录、要复制的话里可以改的空、卡住时贴给 AI 的那段话。
// 全部只存在读者自己的浏览器里（localStorage），网站没有后端。存不了（无痕、禁用存储）也照常能用，只是不记。
// 这个文件里没有任何一种语言的字：页面上要用的文字都从 DOM 的 data-* 里读（文字在 src/data/ui.js 的 progress、askAgent、copy）。
// 存储键的前缀取自 boot.js 那个 <script data-key="xxd-…-site">，所以同一份文件可以原样放到别的教程站。
(() => {
  const nav = document.getElementById("site-nav");
  if (!nav) return;
  const P = (document.querySelector("script[data-key]")?.dataset.key || "xxd-site").replace(/-site$/, "");
  const lang = document.documentElement.lang;
  const CK = P + "-check:", LAST = P + "-last:" + lang, SLOT = P + "-slot:" + lang + ":";
  const get = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return null; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const drop = (k) => { try { localStorage.removeItem(k); } catch {} };
  // 只有一份数据：每个检查点勾了哪几条（<前缀>-check:<id>）。「这一页做完了」是从它算出来的，不另存
  const isDone = (id) => { const s = get(CK + id); return Array.isArray(s) && s.length > 0 && s.every(Boolean); };

  // 侧栏里按顺序排着的课和步骤：{ id, check, href, title, el }。没有检查点的页（check 为空）永远不算「做完」
  const track = [...nav.querySelectorAll("a[data-track]")].map((el) => ({
    id: el.dataset.track, check: el.dataset.check || "", href: el.getAttribute("href"),
    title: [...el.children].map((c) => c.textContent.trim()).filter(Boolean).join(". "), el,
  }));
  const done = (p) => !!p.check && isDone(p.check);
  // 一句界面文字：先看元素自己的 data-*，没有就看侧栏上的（有的站把这几句统一放在侧栏那个标签上）
  const str = (el, k) => (el && el.dataset[k]) || nav.dataset[k] || "";

  const markDone = () => {
    for (const el of document.querySelectorAll("[data-check], [data-lesson-check]")) {
      const ok = isDone(el.dataset.check || el.dataset.lessonCheck);
      el.toggleAttribute("data-done", ok);
      if (el.closest("#site-nav")) {
        let sr = el.querySelector(".site-nav__done");
        if (ok && !sr) { sr = document.createElement("span"); sr.className = "xxd-sr-only site-nav__done"; sr.textContent = nav.dataset.doneLabel || ""; el.append(sr); }
        if (!ok && sr) sr.remove();
      }
    }
    const lessons = [...document.querySelectorAll("[data-lesson-check]")];
    const all = document.querySelector(".roadmap__all");
    if (all) all.hidden = !lessons.length || !lessons.every((li) => li.hasAttribute("data-done"));
  };

  // 记下最后打开的是哪一课、哪一步（首页的按钮用它）
  const here = track.find((p) => p.el.getAttribute("aria-current") === "page");
  if (here) put(LAST, { id: here.id });

  // 检查点：勾选、记住；读者亲手勾完最后一条时，出「去下一步」的按钮，侧栏同时打上勾
  for (const box of document.querySelectorAll("[data-checkpoint]")) {
    const key = CK + box.dataset.checkpoint;
    const inputs = [...box.querySelectorAll("input[type=checkbox]")];
    const row = box.querySelector(".checkpoint__done");
    const saved = get(key) || [];
    inputs.forEach((el, i) => { el.checked = !!saved[i]; });
    const next = document.querySelector('.prevnext a[data-dir="next"]');
    if (row && next && !row.querySelector("a")) {
      const a = document.createElement("a");
      a.className = "xxd-btn checkpoint__next"; a.dataset.variant = "primary"; a.dataset.size = "sm"; a.href = next.getAttribute("href");
      a.textContent = [...next.childNodes].map((n) => n.textContent.trim()).filter(Boolean).join(" ");
      row.append(a);
    }
    const update = (byUser) => {
      const all = inputs.every((el) => el.checked);
      if (row) { row.hidden = !all; row.toggleAttribute("data-fresh", all && byUser === true); }
      if (byUser === true) { put(key, inputs.map((el) => el.checked)); markDone(); }
    };
    inputs.forEach((el) => el.addEventListener("change", () => update(true)));
    update(false);
  }
  markDone();

  // 首页的大按钮：来过的人不再从头开始。上次那一页没做完（或者它没有检查点）就接着它；做完了就给它后面第一个没做完的
  const cta = document.getElementById("home-cta");
  const last = get(LAST);
  if (cta && last) {
    const i = track.findIndex((p) => p.id === last.id);
    const to = i < 0 ? null : !done(track[i]) ? track[i] : track.slice(i + 1).find((p) => !done(p));
    if (to) {
      cta.href = to.href;
      cta.querySelector("span").textContent = str(cta, to === track[i] ? "resume" : "next").replace("{title}", to.title);
    }
  }

  // 首页：清掉学习记录。有记录才显示；点两次才清（不弹对话框）
  const reset = document.getElementById("progress-reset");
  if (reset) {
    const own = new RegExp("^" + P.replace(/[^\w-]/g, "") + "-(check|last|slot):");
    const mine = () => { try { return Object.keys(localStorage).filter((k) => own.test(k)); } catch { return []; } };
    const label = reset.dataset.label || str(reset, "reset");
    if (!reset.textContent.trim()) reset.textContent = label;
    reset.hidden = !mine().length;
    let armed = false;
    reset.addEventListener("click", () => {
      if (!armed) { armed = true; reset.textContent = str(reset, "sure"); return; }
      mine().forEach(drop);
      reset.textContent = str(reset, "cleared"); reset.disabled = true;
      markDone();
      if (cta) { cta.href = cta.dataset.href; cta.querySelector("span").textContent = cta.dataset.label; }
    });
    reset.addEventListener("blur", () => { if (armed && !reset.disabled) { armed = false; reset.textContent = label; } });
  }

  // 卡住了贴给 AI 的那段话：这一页有检查点，就把每一条接进去（放在最后一句前面）。
  // AI 常常打不开网页，有了这几条它不用看教程也能对照
  const ask = document.querySelector("#askagent-text code"), cp = document.querySelector("[data-checkpoint]");
  if (ask && cp) {
    const lines = ask.textContent.split("\n");
    const items = [...cp.querySelectorAll("li")].map((li, i) => `${i + 1}. ${li.textContent.trim()}`);
    lines.splice(lines.length - 1, 0, ask.closest(".askagent").dataset.checks, ...items);
    ask.textContent = lines.join("\n");
  }

  // 要复制的话里的「空」：读者改成自己的话，记住；清空了就放回例子里的字；回车不换行
  for (const el of document.querySelectorAll(".copy-slot")) {
    const key = SLOT + el.dataset.slot;
    // 不认 contenteditable="plaintext-only" 的浏览器（老版本 Firefox）：退回普通可编辑，粘贴时只留文字
    if (!el.isContentEditable) {
      el.contentEditable = "true";
      el.addEventListener("paste", (e) => { e.preventDefault(); document.execCommand("insertText", false, (e.clipboardData?.getData("text/plain") || "").replace(/\s*\n\s*/g, " ")); });
    }
    const mine = get(key);
    if (typeof mine === "string" && mine) el.textContent = mine;
    const sync = () => { el.toggleAttribute("data-edited", el.textContent !== el.dataset.default); };
    sync();
    el.addEventListener("input", () => { const v = el.textContent.replace(/\n/g, " "); if (v.trim() && v !== el.dataset.default) put(key, v); else drop(key); sync(); });
    el.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); el.blur(); } });
    el.addEventListener("blur", () => { if (!el.textContent.trim()) { el.textContent = el.dataset.default; sync(); } });
  }
})();
