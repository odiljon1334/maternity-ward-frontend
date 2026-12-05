/**
 * Landing sahifasidagi jonli sahnalar (vanilla DOM). Sahnalar faqat ekranda
 * ko'ringanda ishlaydi; qaytarilgan funksiya barcha taymer va kuzatuvchilarni
 * to'xtatadi (sahifadan chiqilganda yoki React StrictMode qayta ulaganda).
 */
import { FLAT_MAX_STAFF, FLAT_MONTHLY_PRICE, formatSom } from "@/lib/pricing";

type Cycle = () => Promise<void>;

export function startLandingScenes(): () => void {
  let alive = true;
  const intervals = new Set<number>();
  const timeouts = new Set<number>();
  const frames = new Set<number>();
  const observers: IntersectionObserver[] = [];
  const cleanups: (() => void)[] = [];
  const RM = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
    document.getElementById(id) as T | null;
  const every = (fn: () => void, ms: number) => {
    const id = window.setInterval(fn, ms);
    intervals.add(id);
    return id;
  };
  const stopEvery = (id: number | null) => {
    if (id == null) return;
    window.clearInterval(id);
    intervals.delete(id);
  };
  const raf = (fn: FrameRequestCallback) => {
    const id = requestAnimationFrame((t) => {
      frames.delete(id);
      fn(t);
    });
    frames.add(id);
    return id;
  };
  // Sahifa yopilgach sleep hech qachon qaytmaydi — sikl o'z-o'zidan to'xtaydi
  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      if (!alive) return;
      const id = window.setTimeout(() => {
        timeouts.delete(id);
        if (alive) resolve();
      }, RM ? 0 : ms);
      timeouts.add(id);
    });
  const on = (el: EventTarget | null, ev: string, fn: EventListener) => {
    if (!el) return;
    el.addEventListener(ev, fn);
    cleanups.push(() => el.removeEventListener(ev, fn));
  };
  const onVisible = (el: Element | null, start: () => void, stop: () => void) => {
    if (!el) return;
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => (e.isIntersecting ? start() : stop())),
      { threshold: 0.3 },
    );
    io.observe(el);
    observers.push(io);
  };
  /** Ko'rinib turganda tsiklni aylantiradi; RM — bir marta yakuniy holat */
  const loopWhileVisible = (id: string, cycle: (isRunning: () => boolean) => Cycle) => {
    let run = false;
    const runner = cycle(() => run && alive);
    if (RM) {
      run = true;
      void runner();
      return;
    }
    onVisible($(id), () => {
      if (!run) {
        run = true;
        void runner();
      }
    }, () => {
      run = false;
    });
  };

  // ── Ko'rinish animatsiyasi (.rv → .in) ──
  const reveal = new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          reveal.unobserve(e.target);
        }
      }),
    { threshold: 0.15 },
  );
  document.querySelectorAll(".spx .rv").forEach((el) => reveal.observe(el));
  observers.push(reveal);

  // ── Hero: jonli lenta ──
  {
    const people = [
      ["SY", "Sardor Yo'ldoshev", "Face ID · Ombor", "late", "+18 daq"],
      ["JR", "Javohir Rahimov", "Face ID · Ishlab chiqarish", "ok", "08:01"],
      ["NA", "Nodira Aliyeva", "GPS + selfi · Filial №2", "ok", "08:03"],
    ];
    let k = 0;
    let n = 184;
    const feed = $("feed");
    const cnt = $("cnt");
    if (!RM && feed && cnt)
      every(() => {
        const p = people[k++ % people.length];
        const r = document.createElement("div");
        r.className = "row new";
        r.innerHTML = `<span class="av">${p[0]}</span><span>${p[1]}<small>${p[2]}</small></span><span class="st ${p[3]}">${p[4]}</span>`;
        feed.prepend(r);
        feed.lastElementChild?.remove();
        cnt.textContent = String(++n);
      }, 2600);
  }

  // ── Excel varaqlari ──
  {
    const X: Record<string, [string[], string[][], string[]]> = {
      "Haftalik davomat": [["Xodim", "Du", "Se", "Ch", "Pa", "Ju", "Jami soat"], [["Aziz Umarov", "8:02", "7:58", "8:00", "8:05", "7:55", "45,5"], ["Dilnoza Karimova", "8:24", "8:10", "7:59", "8:00", "8:12", "43,1"], ["Malika Tursunova", "7:52", "7:50", "—", "7:55", "7:49", "36,0"]], ["Jami", "", "", "", "", "", "124,6"]],
      "Oylik davomat": [["Xodim", "Ish kuni", "Keldi", "Kechikdi", "Kelmadi", "Kechikish, daq"], [["Aziz Umarov", "22", "22", "1", "0", "5"], ["Dilnoza Karimova", "22", "21", "4", "1", "62"], ["Malika Tursunova", "22", "20", "0", "2", "0"]], ["Jami", "66", "63", "5", "3", "67"]],
      "Oylik maosh": [["Xodim", "Stavka", "Ishlangan soat", "KPI", "Ushlanma", "Qo'lga"], [["Aziz Umarov", "6 000 000", "176", "300 000", "0", "6 300 000"], ["Dilnoza Karimova", "5 500 000", "165,3", "0", "120 000", "5 046 000"], ["Malika Tursunova", "5 000 000", "160", "0", "500 000 avans", "4 045 000"]], ["Jami", "", "", "300 000", "620 000", "15 391 000"]],
      "T-13 tabel": [["Xodim", "1", "2", "3", "4", "5", "…", "Jami"], [["Aziz Umarov", "8", "8", "8", "8", "8", "…", "176"], ["Dilnoza Karimova", "8", "8", "Б", "8", "8", "…", "168"], ["Malika Tursunova", "8", "О", "О", "8", "8", "…", "160"]], ["", "", "", "", "", "", "", ""]],
    };
    const sheet = $("sheet");
    const tabs = Array.from(document.querySelectorAll<HTMLElement>("#xtabs span"));
    let ti = 0;
    const draw = (name: string) => {
      if (!sheet) return;
      const [h, rows, tot] = X[name];
      sheet.innerHTML = `<div class="xh">▦ ${name.toLowerCase().replace(/ /g, "_")}_dekabr.xlsx</div><table><thead><tr>${h.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${rows.map((r, i) => `<tr style="animation-delay:${i * 0.12}s">${r.map((c, j) => `<td class="${j ? "n" : ""}">${c}</td>`).join("")}</tr>`).join("")}<tr class="tot">${tot.map((c, j) => `<td class="${j ? "n" : ""}">${c}</td>`).join("")}</tr></tbody></table>`;
    };
    const sel = (i: number) => {
      ti = i;
      tabs.forEach((t, j) => {
        t.classList.toggle("on", j === i);
        t.setAttribute("aria-selected", String(j === i));
      });
      draw(tabs[i]?.textContent ?? "");
    };
    let auto: number | null = null;
    tabs.forEach((t, i) => on(t, "click", () => sel(i)));
    if (tabs.length) sel(0);
    if (!RM)
      onVisible(sheet, () => {
        stopEvery(auto);
        auto = every(() => sel((ti + 1) % tabs.length), 4000);
      }, () => stopEvery(auto));
  }

  // ── 1) Bir ish kuni simulyatsiyasi ──
  {
    const T0 = 7 * 60, T1 = 19 * 60, SH = 8 * 60;
    const X = (m: number) => ((m - T0) / (T1 - T0)) * 100 + "%";
    const P: [string, string, number | null, number | null][] = [
      ["AU", "Aziz Umarov", 7 * 60 + 55, 18 * 60],
      ["DK", "Dilnoza Karimova", 8 * 60 + 24, 18 * 60 + 5],
      ["MT", "Malika Tursunova", 7 * 60 + 50, 17 * 60 + 58],
      ["SY", "Sardor Yo'ldoshev", 8 * 60 + 43, 18 * 60],
      ["GN", "Gulnora Nazarova", 7 * 60 + 58, 18 * 60 + 2],
      ["JR", "Javohir Rahimov", null, null],
    ];
    const ticks = $("dTicks");
    const lanes = $("dLanes");
    if (ticks && lanes) {
      ticks.innerHTML = "";
      for (let h = 7; h <= 19; h += 2)
        ticks.insertAdjacentHTML("beforeend", `<span style="left:${X(h * 60)}">${String(h).padStart(2, "0")}:00</span>`);
      lanes.innerHTML =
        P.map((p, i) => `<div class="lane"><span class="who"><i id="av${i}">${p[0]}</i>${p[1]}</span><div class="trk"><span class="start" style="left:${X(SH)}"></span><span class="sg lost" id="l${i}"></span><span class="sg work" id="w${i}"></span><span class="sg abs" id="a${i}" style="left:${X(SH)};right:0"></span><span class="tag" id="g${i}"></span></div></div>`).join("") +
        `<div style="position:absolute;left:150px;right:0;top:0;bottom:0;pointer-events:none"><span class="now" id="dNow"></span></div>`;
      const fmt = (m: number) => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
      const render = (t: number) => {
        $("dClock")!.textContent = fmt(Math.floor(t));
        $("dNow")!.style.left = X(t);
        let inC = 0, late = 0, lost = 0, work = 0;
        P.forEach(([, , a, d], i) => {
          const w = $("w" + i)!, l = $("l" + i)!, g = $("g" + i)!, av = $("av" + i)!;
          if (a === null || d === null) {
            const miss = t >= SH + 60;
            $("a" + i)!.style.opacity = miss ? "1" : "0";
            av.className = miss ? "miss" : "";
            g.textContent = "Kelmadi";
            g.style.left = X(SH + 60);
            g.style.color = "var(--miss)";
            g.classList.toggle("show", miss);
            return;
          }
          if (t < a) {
            w.style.width = "0";
            l.style.width = "0";
            g.classList.remove("show");
            av.className = "";
            return;
          }
          inC++;
          const end = Math.min(t, d);
          w.style.left = X(a);
          w.style.width = `calc(${X(end)} - ${X(a)})`;
          work += end - a;
          if (a > SH) {
            late++;
            lost += a - SH;
            l.style.left = X(SH);
            l.style.width = `calc(${X(a)} - ${X(SH)})`;
            g.textContent = "+" + (a - SH) + " daq";
            g.style.color = "var(--late)";
            av.className = "late";
          } else {
            l.style.width = "0";
            g.textContent = fmt(a);
            g.style.color = "var(--ok)";
            av.className = "ok";
          }
          g.style.left = X(a);
          g.classList.add("show");
        });
        $("tIn")!.textContent = inC + " / " + P.length;
        $("tLate")!.textContent = String(late);
        $("tLost")!.textContent = lost + " daq";
        $("tWork")!.textContent = (work / 60).toFixed(1).replace(".", ",");
      };
      let frame: number | null = null, t = T0, last = 0;
      const SPEED = (T1 - T0) / 11000; // butun kun 11 soniyada
      const loop = (ts: number) => {
        if (!last) last = ts;
        t += (ts - last) * SPEED;
        last = ts;
        if (t >= T1 + 60) t = T0;
        render(Math.min(t, T1));
        frame = raf(loop);
      };
      render(T0);
      if (RM) render(T1);
      else
        onVisible($("daySc"), () => {
          if (frame == null) {
            last = 0;
            frame = raf(loop);
          }
        }, () => {
          if (frame != null) cancelAnimationFrame(frame);
          frame = null;
        });
    }
  }

  // ── 2) Smena birjasi ──
  {
    const days = ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"];
    const R: [string, string][] = [["Aziz U.", "dddddn-"], ["Dilnoza K.", "nn-ddd-"], ["Malika T.", "dd-dd--"], ["Sardor Y.", "-ddnn-d"], ["Birja", "-------"]];
    const g = $("g7");
    if (g) {
      g.innerHTML = "<span></span>" + days.map((d) => `<span class="h">${d}</span>`).join("");
      R.forEach(([name, s], ri) => {
        g.insertAdjacentHTML("beforeend", `<span class="nm" ${ri === 4 ? 'style="color:var(--late)"' : ""}>${name}</span>`);
        Array.from(s).forEach((c, ci) => {
          const open = ri === 4 && ci === 5;
          g.insertAdjacentHTML("beforeend", `<span class="cell ${open ? "open" : c === "d" ? "d" : c === "n" ? "n" : ""}" ${open ? 'id="openCell"' : ""}>${open ? "Bo'sh" : c === "d" ? "08–20" : c === "n" ? "20–08" : ""}</span>`);
        });
      });
      const cell = $("openCell")!, spk = $("spk")!, take = $("xTake")!;
      const b = [$("xb1")!, $("xb2")!, $("xb3")!];
      const fire = async (cls: string) => {
        spk.className = "spark";
        void spk.offsetWidth;
        spk.className = "spark " + cls;
        await sleep(1000);
      };
      loopWhileVisible("xSc", (running) => async () => {
        while (running()) {
          cell.className = "cell open";
          cell.textContent = "Bo'sh";
          b.forEach((x) => x.classList.remove("show"));
          take.classList.remove("hit");
          spk.className = "spark";
          await sleep(600);
          cell.classList.add("pulse");
          await sleep(1400);
          await fire("go");
          b[0].classList.add("show");
          await sleep(1600);
          take.classList.add("hit");
          await sleep(500);
          b[1].classList.add("show");
          await sleep(900);
          await fire("back");
          cell.className = "cell filled";
          cell.textContent = "Malika T.";
          b[2].classList.add("show");
          await sleep(3200);
          if (RM) break;
        }
      });
    }
  }

  // ── 3) Terminal uzilishi ──
  {
    const dev = $("dev"), pk1 = $("pk1"), pk2 = $("pk2"), core = $("core"), watch = $("watch"), nOff = $("nOff"), nOn = $("nOn"), cue = $("cue");
    if (dev && pk1 && pk2 && core && watch && nOff && nOn && cue)
      loopWhileVisible("tSc", (running) => async () => {
        while (running()) {
          dev.classList.remove("dead");
          pk1.classList.remove("off");
          pk2.setAttribute("class", "pk off");
          core.classList.remove("warn");
          watch.textContent = "aloqa: barqaror";
          nOff.classList.remove("show");
          nOn.classList.remove("show");
          cue.textContent = "Terminal ishlayapti";
          cue.classList.remove("bad");
          await sleep(2200);
          dev.classList.add("dead");
          pk1.classList.add("off");
          cue.textContent = "⚡ Svet o'chdi · Wi-Fi uzildi";
          cue.classList.add("bad");
          await sleep(900);
          core.classList.add("warn");
          for (let s = 1; s <= 3; s++) {
            watch.textContent = `javob yo'q · ${s} daq`;
            await sleep(550);
          }
          pk2.setAttribute("class", "pk alert");
          await sleep(900);
          nOff.classList.add("show");
          pk2.setAttribute("class", "pk off");
          await sleep(2600);
          dev.classList.remove("dead");
          pk1.classList.remove("off");
          core.classList.remove("warn");
          watch.textContent = "aloqa: tiklandi";
          cue.textContent = "Terminal qayta ishlayapti";
          cue.classList.remove("bad");
          pk2.setAttribute("class", "pk");
          await sleep(900);
          nOn.classList.add("show");
          pk2.setAttribute("class", "pk off");
          await sleep(3200);
          if (RM) break;
        }
      });
  }

  // ── 4) Live xarita ──
  {
    const pin = $("pinMT"), t1 = $("mToast"), t2 = $("mToast2"), cnt = $("mapCnt");
    if (pin && t1 && t2 && cnt)
      loopWhileVisible("mapSc", (running) => async () => {
        while (running()) {
          pin.className = "pin mv";
          pin.style.left = "12%";
          pin.style.top = "80%";
          t1.classList.remove("show");
          t2.classList.remove("show");
          cnt.textContent = "Geozonada: 2 · Tashqarida: 1";
          await sleep(900);
          pin.style.left = "30%";
          pin.style.top = "72%";
          await sleep(2400);
          pin.style.left = "42%";
          pin.style.top = "62%";
          await sleep(2400);
          pin.className = "pin in";
          t1.classList.add("show");
          cnt.textContent = "Geozonada: 3 · Tashqarida: 1";
          await sleep(1400);
          t2.classList.add("show");
          await sleep(3600);
          if (RM) break;
        }
      });
  }

  // ── 5) Terminal o'rnatish: yuz → eshik ──
  {
    const fbx = $("fbx"), door = $("door");
    if (fbx && door)
      loopWhileVisible("setSc", (running) => async () => {
        while (running()) {
          fbx.classList.remove("ok");
          door.classList.remove("open");
          await sleep(1400);
          fbx.classList.add("ok");
          await sleep(1100);
          door.classList.add("open");
          await sleep(2200);
          if (RM) break;
        }
      });
  }

  // ── 6) Uch qadam ──
  {
    const st = [$("st1"), $("st2"), $("st3")];
    const emp = $("emp3"), led = $("led3t");
    if (st.every(Boolean) && emp && led)
      loopWhileVisible("stSc", (running) => async () => {
        while (running()) {
          st.forEach((s) => s!.classList.remove("on", "done"));
          emp.textContent = "0";
          led.textContent = "Terminal ulanmoqda…";
          await sleep(500);
          st[0]!.classList.add("on");
          await sleep(2700);
          st[1]!.classList.add("on");
          for (let n = 0; n <= 48; n += 4) {
            emp.textContent = String(n);
            await sleep(60);
          }
          await sleep(1800);
          st[2]!.classList.add("on");
          await sleep(1200);
          st[2]!.classList.add("done");
          led.textContent = "Terminal onlayn";
          await sleep(3500);
          if (RM) break;
        }
      });
  }

  // ── 7) Narx slayderi ──
  {
    const r = $<HTMLInputElement>("rng"), N = $("pN"), V = $("pV"), U = $("pU"), C = $<HTMLAnchorElement>("pCta");
    if (r && N && V && U && C) {
      const upd = () => {
        const n = +r.value;
        r.style.setProperty("--p", ((n - 1) / 199) * 100 + "%");
        N.textContent = n >= 200 ? "200+" : String(n);
        if (n <= FLAT_MAX_STAFF) {
          V.textContent = `${formatSom(FLAT_MONTHLY_PRICE)} so'm`;
          U.textContent = `oyiga · 1–${FLAT_MAX_STAFF} xodim`;
          C.textContent = "14 kun bepul sinash";
          C.href = "/boshlash";
        } else {
          V.textContent = "Kelishamiz";
          U.textContent = `${FLAT_MAX_STAFF} dan ortiq xodim · individual narx`;
          C.textContent = "Taklif so'rash";
          C.href = "/boshlash#demo";
        }
      };
      on(r, "input", upd);
      upd();
    }
  }

  // ── 8) Ilovaning haqiqiy ekranlari ──
  {
    const D: [string, string, string[]][] = [
      ["Selfi va GPS bilan kelish-ketish", "Xodim ish joyiga yetib kelgach bitta tugmani bosadi: ilova joylashuvni ish joyi radiusi bilan solishtiradi va selfi oladi.", ["Ish joyidan tashqarida yoki soxta GPS bilan belgilab bo'lmaydi", "Kechiksa, ilovaning o'zidan rahbarga sababini yuboradi", "Joylashuv faqat ish vaqtida kuzatiladi"]],
      ["Oylik davomat — xodimning o'zi ko'radi", "Har kun uchun kelgan-ketgan vaqti, kechikish va ishlangan soatlar taqvimda.", ["Keldi, kechikdi, kelmadi, ta'til — rangli taqvim", "Davomat foizi va jami ishlangan soat", "Kunni bosib, aniq vaqtlarni ko'rish"]],
      ["Shaxsiy ish grafigi va smenalar", "Kunduzgi va tungi smenalar, dam olish kunlari va keyingi smena bir qarashda.", ["Keyingi smena va oylik reja soatlari", "Hamkasb bilan smena almashish", "Ishga chiqishdan oldin Telegram eslatmasi"]],
      ["Ta'til, kechikish va almashish so'rovlari", "So'rov bir tugmada yuboriladi, javob ilovada va Telegram'da keladi.", ["Holat: kutilmoqda, tasdiqlandi yoki rad etildi", "Tasdiqlangan kechikish oylikda uzrli hisoblanadi", "Almashishdan keyin grafik o'zi yangilanadi"]],
      ["Maosh varaqasi telefonda", "Hisoblangan summa, avans va ushlanmalar sababi bilan.", ["Har bir qo'shimcha va ushlanmaning izohi", "Ilovadan avans so'rash", "Oy yopilgach — rasmiy varaqa"]],
    ];
    const tabs = Array.from(document.querySelectorAll<HTMLElement>("#atabs button"));
    const imgs = Array.from(document.querySelectorAll<HTMLElement>("#glass img"));
    const box = $("adesc");
    let cur = 0, timer: number | null = null;
    const show = (i: number) => {
      if (!box) return;
      cur = i;
      tabs.forEach((t, j) => {
        t.classList.toggle("on", j === i);
        t.setAttribute("aria-selected", String(j === i));
      });
      imgs.forEach((m, j) => m.classList.toggle("on", j === i));
      box.classList.add("swap");
      const id = window.setTimeout(() => {
        timeouts.delete(id);
        const [h, p, l] = D[i];
        box.querySelector("h3")!.textContent = h;
        box.querySelector("p")!.textContent = p;
        const ul = box.querySelector("ul")!;
        ul.replaceChildren(...l.map((x) => Object.assign(document.createElement("li"), { textContent: x })));
        box.classList.remove("swap");
      }, RM ? 0 : 200);
      timeouts.add(id);
    };
    const auto = () => {
      stopEvery(timer);
      if (!RM) timer = every(() => show((cur + 1) % D.length), 4500);
    };
    tabs.forEach((t, i) => on(t, "click", () => {
      show(i);
      auto();
    }));
    show(0);
    onVisible($("glass"), auto, () => stopEvery(timer));
  }

  // ── 9) Tejamkorlik kalkulyatori (RoiCalculatorSection modeli) ──
  {
    const E = $<HTMLInputElement>("rEmp"), Sl = $<HTMLInputElement>("rSal"), M = $<HTMLInputElement>("rMin");
    if (E && Sl && M) {
      const f = (n: number) => formatSom(n) + " so'm";
      let shown = 0, anim: number | null = null, sign = "+";
      const pct = (el: HTMLInputElement) => ((+el.value - +el.min) / (+el.max - +el.min)) * 100 + "%";
      const count = (to: number) => {
        if (anim != null) cancelAnimationFrame(anim);
        const from = shown, t0 = performance.now(), d = RM ? 0 : 600;
        const step = (t: number) => {
          const k = d ? Math.min(1, (t - t0) / d) : 1;
          shown = from + (to - from) * (1 - Math.pow(1 - k, 3));
          $("rNet")!.textContent = (shown > 0 ? sign : "") + f(shown);
          if (k < 1) anim = raf(step);
        };
        anim = raf(step);
      };
      const upd = () => {
        [E, Sl, M].forEach((el) => el.style.setProperty("--p", pct(el)));
        const e = +E.value, s = +Sl.value, m = +M.value, minute = s / (22 * 480);
        const late = e * m * 22 * minute, adm = e * s * 0.025, loss = late + adm;
        const nego = e > FLAT_MAX_STAFF;
        const cost = FLAT_MONTHLY_PRICE;
        $("rEmpV")!.textContent = (e >= 500 ? "500+" : e) + " nafar";
        $("rSalV")!.textContent = f(s);
        $("rMinV")!.textContent = m + " daq";
        $("rLate")!.textContent = f(late);
        $("rAdm")!.textContent = f(adm);
        $("bLate")!.style.width = (late / loss) * 100 + "%";
        $("bAdm")!.style.width = (adm / loss) * 100 + "%";
        $("cLoss")!.style.width = "100%";
        $("cLoss")!.textContent = f(loss);
        // 50+ xodimda narx noma'lum — "tejash" emas, yo'qotishning o'zi ko'rsatiladi
        $("rK")!.textContent = nego ? "Hozir har oy yo'qotilmoqda" : "StaffPlusPRO bilan har oy tejaladi";
        sign = nego ? "−" : "+";
        $("rNet")!.classList.toggle("loss", nego);
        count(nego ? loss : Math.max(0, loss - cost));
        $("rYear")!.textContent = nego ? f(loss * 12) + " — narx kelishilgach tejash aniqlanadi" : "+" + f(Math.max(0, loss - cost) * 12);
        $("rCost")!.textContent = nego ? "Kelishamiz" : f(cost);
        $("rRoi")!.textContent = nego ? "—" : Math.round(loss / cost) + "x";
        $("cCost")!.style.width = nego ? "auto" : Math.max(4, (cost / loss) * 100) + "%";
        $("cCost")!.textContent = nego ? "Kelishamiz" : formatSom(cost);
        const host = $("roi");
        if (host) Object.assign(host.dataset, { employees: String(e), salary: String(s), minutes: String(m), loss: String(Math.round(loss)), savings: String(nego ? 0 : Math.round(Math.max(0, loss - cost))) });
      };
      [E, Sl, M].forEach((el) => on(el, "input", upd));
      upd();
    }
  }

  // ── 10) APK o'rnatish qadamlari ──
  {
    const li = Array.from(document.querySelectorAll<HTMLElement>("#isteps li"));
    let k = 0, t: number | null = null;
    const tick = () => {
      li.forEach((e, i) => {
        e.classList.toggle("on", i === k);
        e.classList.toggle("done", i < k);
      });
      k = (k + 1) % (li.length + 1);
    };
    if (RM) li.forEach((e) => e.classList.add("done"));
    else
      onVisible($("inst"), () => {
        stopEvery(t);
        t = every(tick, 1300);
        tick();
      }, () => stopEvery(t));
  }

  // ── Brend ranglari ──
  on($("sw"), "click", (e) => {
    const target = e.target as HTMLElement;
    const c = target.dataset.c;
    if (!c) return;
    document.querySelectorAll("#sw i").forEach((i) => i.classList.toggle("sel", i === target));
    $("stage")?.style.setProperty("--brand", c);
  });

  return () => {
    alive = false;
    intervals.forEach((id) => window.clearInterval(id));
    timeouts.forEach((id) => window.clearTimeout(id));
    frames.forEach((id) => cancelAnimationFrame(id));
    observers.forEach((o) => o.disconnect());
    cleanups.forEach((fn) => fn());
  };
}
