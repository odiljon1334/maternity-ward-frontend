/* Avtomatik: maketdan (landing/index.html) o'girilgan. Statik belgilash —
   jonli qismlar landing-scenes.ts orqali id bo'yicha boshqariladi. */
import { memo, type CSSProperties } from "react";
import Image from "next/image";
import { SUPPORT_BOT_URL } from "@/lib/contacts";
import { ApkButton, ProposalButton } from "./LandingIslands";

function LandingMarkupImpl() {
  return (
    <>
<header className="hero">
  <div className="beams"><div className="beam"></div><div className="beam"></div><div className="beam"></div></div>
  <div className="lattice"></div>
  <nav className="top">
    <span className="l"><a href="#owner">Imkoniyatlar</a> · <a href="#price">Narx</a> · <a href="#mobile">Ilova</a> · <a href="/boshlash#demo">Demo</a></span>
    <span className="mark">S+</span>
    <span className="r"><a href="/login">Kirish</a><a className="cap" href="/boshlash">14 kun bepul</a></span>
  </nav>
  <div className="rv">
    <div className="eyebrow">Korxona va muassasalar uchun</div>
    <div className="frame">
      <span className="dot" style={{"left":"-42px","top":"-2px"} as CSSProperties}></span><span className="dot" style={{"right":"-42px","top":"-2px"} as CSSProperties}></span>
      <span className="dot" style={{"left":"-42px","bottom":"-2px"} as CSSProperties}></span><span className="dot" style={{"right":"-42px","bottom":"-2px"} as CSSProperties}></span>
      <div className="wordmark">StaffPlus<span>PRO</span></div>
    </div>
    <div className="promise"><div className="l1">Kim keldi, kim kechikdi — bir qarashda.</div><div className="l2">Davomat, smena va maosh bitta tizimda.</div></div>
  </div>
  <div className="fan rv" style={{"transitionDelay":".3s"} as CSSProperties}>
    <div className="panel s left">
      <div className="ph"><b>Mobil check-in</b><i>07:52</i></div>
      <div className="phone">
        <div className="shift">Bugungi smena<b>08:00 – 17:00</b><div className="bar"><i></i></div></div>
        <div className="scan"><div className="ring"></div></div>
        <div className="demo-btn">Kelishni tasdiqlash</div>
      </div>
    </div>
    <div className="panel c">
      <div className="ph"><b>Bugun · Bosh ofis</b><i>● jonli</i></div>
      <div className="kp"><div>Kelgan<em id="cnt">184</em></div><div>Kechikkan<em>12</em></div><div>Ta&apos;tilda<em>9</em></div></div>
      <div className="feed" id="feed">
        <div className="row"><span className="av">AU</span><span>Aziz Umarov<small>Face ID · Ishlab chiqarish</small></span><span className="st ok">07:58</span></div>
        <div className="row"><span className="av">DK</span><span>Dilnoza Karimova<small>Face ID · Buxgalteriya</small></span><span className="st late">+24 daq</span></div>
        <div className="row"><span className="av">MT</span><span>Malika Tursunova<small>GPS + selfi · Filial №2</small></span><span className="st ok">07:52</span></div>
        <div className="row"><span className="av">GN</span><span>Gulnora Nazarova<small>Face ID · Savdo bo&apos;limi</small></span><span className="st ok">07:49</span></div>
      </div>
    </div>
    <div className="panel s right">
      <div className="ph"><b>Telegram · Rahbar</b><i>09:00</i></div>
      <div className="tg">
        <div className="msg"><b>Ertalabki hisobot</b><br />Kelgan: 184 / 212<br />Kechikkan: 12<br />Kelmagan: 7</div>
        <div className="msg"><b>Kechikish xabari</b><br />S. Yo&apos;ldoshev: &quot;Tirbandlik, 15 daqiqa&quot;</div>
      </div>
    </div>
  </div>
  <div className="strip rv"><span>Face ID terminal</span><span>GPS + selfi</span><span>Smena va birja</span><span>Excel hisobotlar</span><span>Maosh hisobi</span><span>Telegram xabarlar</span></div>
  <div className="seg rv"><span>Klinika va shifoxona</span><span>Zavod va ishlab chiqarish</span><span>Ofis va IT</span><span>Savdo va filiallar</span><span>Ta&apos;lim muassasalari</span></div>
</header>

<section className="chapter wrap" id="owner" data-acc="amber">
  <div className="eyebrow rv">Biznes egasi uchun</div>
  <h2 className="lum rv" style={{"marginTop":"20px"} as CSSProperties}>Bir ish kuni.<br />Har bir daqiqa hisobda.</h2>
  <div className="scene rv" id="daySc">
    <div className="cap-line"><b>Bugun · Ishlab chiqarish sexi</b><span className="clock" id="dClock">07:00</span></div>
    <div className="day">
      <div className="axis"><span></span><div className="ticks" id="dTicks"></div></div>
      <div className="lanes" id="dLanes"></div>
    </div>
    <div className="totals">
      <div>Keldi<em id="tIn">0 / 6</em></div>
      <div>Kechikkan<em id="tLate">0</em></div>
      <div>Yo&apos;qotilgan vaqt<em id="tLost">0 daq</em></div>
      <div>Ishlangan soat<em id="tWork">0,0</em></div>
    </div>
  </div>
</section>
<section className="chapter wrap" id="roi" data-acc="mint">
  <div className="eyebrow rv">Tejamkorlik</div>
  <h2 className="lum rv" style={{"marginTop":"20px"} as CSSProperties}>Korxonangiz har oy<br />qancha yo&apos;qotyapti?</h2>
  <div className="roi">
    <div className="panel2 rv">
      <div className="sl" style={{"--c":"56,189,248"} as CSSProperties}><div className="top2">Xodimlar soni<span className="val" id="rEmpV">30 nafar</span></div>
        <input type="range" id="rEmp" min="5" max="500" step="5" defaultValue="30" aria-label="Xodimlar soni" /><div className="rng2"><span>5</span><span>500+</span></div></div>
      <div className="sl" style={{"--c":"52,211,153"} as CSSProperties}><div className="top2">O&apos;rtacha oylik maosh<span className="val" id="rSalV">4 500 000 so&apos;m</span></div>
        <input type="range" id="rSal" min="2000000" max="15000000" step="250000" defaultValue="4500000" aria-label="O'rtacha oylik maosh" /><div className="rng2"><span>2 mln</span><span>15 mln</span></div></div>
      <div className="sl" style={{"--c":"251,191,36"} as CSSProperties}><div className="top2">Kunlik yo&apos;qotilgan vaqt (bir xodim)<span className="val" id="rMinV">15 daq</span></div>
        <input type="range" id="rMin" min="5" max="45" defaultValue="15" aria-label="Kunlik yo'qotilgan vaqt" /><div className="rng2"><span>5 daq · intizomli</span><span>45 daq</span></div></div>
      <div className="loss"><div className="t">Hozir har oy yo&apos;qotilayotgan mablag&apos;</div>
        <div className="lbar"><i id="bLate" style={{"background":"#fbbf24"} as CSSProperties}></i><i id="bAdm" style={{"background":"#fb7185"} as CSSProperties}></i></div>
        <div className="lrow" style={{"--dot":"#fbbf24"} as CSSProperties}><span>Kechikish va erta ketishga to&apos;lanayotgan maosh</span><b id="rLate"></b></div>
        <div className="lrow" style={{"--dot":"#fb7185"} as CSSProperties}><span>Qo&apos;lda tabel va hisob xatolari (~2,5%)</span><b id="rAdm"></b></div>
      </div>
    </div>
    <div className="panel2 res rv">
      <div className="k" id="rK">StaffPlusPRO bilan har oy tejaladi</div>
      <div className="big" id="rNet">0 so&apos;m</div>
      <div className="yr">Yiliga: <b id="rYear"></b></div>
      <div className="cmp">
        <div className="row3">Yo&apos;qotish<div className="b3" id="cLoss" style={{"background":"linear-gradient(90deg,#fbbf24,#fb7185)"} as CSSProperties}></div></div>
        <div className="row3">StaffPlusPRO<div className="b3" id="cCost" style={{"background":"linear-gradient(90deg,#38bdf8,#34d399)"} as CSSProperties}></div></div>
      </div>
      <div className="tiles2"><div>Har 1 so&apos;m qaytimi<b id="rRoi"></b></div><div>StaffPlusPRO oylik<b id="rCost"></b></div></div>
      <div className="ctas"><a className="btn-solid" href="/boshlash">14 kunlik sinovni boshlash →</a><ProposalButton /></div>
      <div className="fine">Taxminiy hisob: 22 ish kuni × 8 soat. Kechikish narxi = xodimlar × daqiqa × 22 × (maosh ÷ 10 560). 50 dan ortiq xodimda narx kelishiladi.</div>
    </div>
  </div>
</section>



<section className="chapter wrap">
  <div className="eyebrow rv">Bitta zanjir</div>
  <h2 className="lum rv" style={{"marginTop":"20px"} as CSSProperties}>Terminal. Telefon. Tabel.<br />Hammasi bir joyda.</h2>
  <p className="desc rv">Terminal va mobil ilovadagi har bir belgi smena, maosh va hisobotga o&apos;zi ulanadi.</p>
  <div className="circuit rv">
    <svg viewBox="0 0 1040 420" preserveAspectRatio="none">
      <path className="trace" d="M520 210 H360 L330 180 V90 H190" /><path className="trace" d="M520 210 H360 L330 240 V330 H190" />
      <path className="trace" d="M520 210 H680 L710 180 V90 H850" /><path className="trace" d="M520 210 H680 L710 240 V330 H850" />
      <path className="flow" d="M190 90 H330 V180 L360 210 H520" /><path className="flow" style={{"animationDelay":"-1s"} as CSSProperties} d="M190 330 H330 V240 L360 210 H520" />
      <path className="flow" style={{"animationDelay":"-2s"} as CSSProperties} d="M520 210 H680 L710 180 V90 H850" /><path className="flow" style={{"animationDelay":"-3s"} as CSSProperties} d="M520 210 H680 L710 240 V330 H850" />
    </svg>
    <div className="mod" style={{"left":"18%","top":"21%"} as CSSProperties}><b>Face ID terminal</b><small>Hikvision · kirish/chiqish</small></div>
    <div className="mod" style={{"left":"18%","top":"79%"} as CSSProperties}><b>Mobil ilova</b><small>Android · iPhone (PWA)</small></div>
    <div className="mod core" style={{"left":"50%","top":"50%"} as CSSProperties}><b>StaffPlusPRO</b><small>smena · davomat · maosh</small></div>
    <div className="mod" style={{"left":"82%","top":"21%"} as CSSProperties}><b>Telegram</b><small>rahbar va xodimga xabar</small></div>
    <div className="mod" style={{"left":"82%","top":"79%"} as CSSProperties}><b>Excel</b><small>davomat · maosh · T-13</small></div>
  </div>
</section>

<section className="chapter wrap" id="excel" data-acc="green">
  <div className="eyebrow rv">Hisobotlar</div>
  <h2 className="lum rv" style={{"marginTop":"20px"} as CSSProperties}>Hafta yoki oy.<br />Bir tugmada Excel.</h2>
  <p className="desc rv">Haftalik va oylik davomat, hisoblangan oylik maosh va T-13 tabel — buxgalteriya to&apos;g&apos;ridan-to&apos;g&apos;ri ishlatadi.</p>
  <div className="browser rv">
    <div className="bstrip"><i></i><i></i><i></i></div>
    <div className="tabs" id="xtabs"><span className="on">Haftalik davomat</span><span>Oylik davomat</span><span>Oylik maosh</span><span>T-13 tabel</span></div>
    <div className="sheet" id="sheet"></div>
  </div>
</section>

<section className="chapter wrap" id="mobile" data-acc="sky">
  <div className="eyebrow rv">Mobil ilova</div>
  <h2 className="lum rv" style={{"marginTop":"20px"} as CSSProperties}>Xodimning cho&apos;ntagida.<br />Android va iPhone.</h2>
  <div className="appx">
    <div className="rv">
      <div className="atabs" id="atabs" role="tablist">
        <button className="on" data-i="0">Kelish</button><button data-i="1">Davomat</button><button data-i="2">Grafik</button><button data-i="3">So&apos;rovlar</button><button data-i="4">Maosh</button>
      </div>
      <div className="adesc" id="adesc"><h3 className="lum"></h3><p></p><ul></ul></div>
      <div className="stores"><a className="cap" href="#inst">⬇ Android: APK yuklab olish</a><a className="cap" href="/ilova#iphone">iPhone (PWA): bosh ekranga qo&apos;shish</a></div>
    </div>
    <div className="rv">
      <div className="handset"><div className="glass" id="glass">
        <Image width={780} height={1688} sizes="(max-width: 940px) 60vw, 280px" className="on" src="/app-screens/checkin.png" alt="Kelish ekrani: bugungi smena, ish joyi radiusi va «Kelishni tasdiqlash» tugmasi" />
        <Image width={780} height={1688} sizes="(max-width: 940px) 60vw, 280px" src="/app-screens/attendance.png" alt="Davomat ekrani: davomat foizi, statistika va oylik taqvim" />
        <Image width={780} height={1688} sizes="(max-width: 940px) 60vw, 280px" src="/app-screens/schedule.png" alt="Grafik ekrani: keyingi smena va haftalik smenalar" />
        <Image width={780} height={1688} sizes="(max-width: 940px) 60vw, 280px" src="/app-screens/requests.png" alt="So'rovlar ekrani: kechikish, ta'til va smena almashish so'rovlari" />
        <Image width={780} height={1688} sizes="(max-width: 940px) 60vw, 280px" src="/app-screens/pay.png" alt="Maosh ekrani: qo'lga tegadigan summa, hisoblangan maosh va avans" />
      </div></div>
      <div className="real">Ilovaning haqiqiy ekranlari · namunaviy ma&apos;lumot</div>
    </div>
  </div>

  <div className="inst rv" id="inst">
    <div><div className="qrbox"><svg viewBox="-2 -2 33 33" role="img" aria-label="clinicuk24.com/ilova QR kodi" shapeRendering="crispEdges"><rect x="-2" y="-2" width="33" height="33" fill="#fff" /><path d="M0,0h1v1h-1zM1,0h1v1h-1zM2,0h1v1h-1zM3,0h1v1h-1zM4,0h1v1h-1zM5,0h1v1h-1zM6,0h1v1h-1zM8,0h1v1h-1zM12,0h1v1h-1zM17,0h1v1h-1zM18,0h1v1h-1zM20,0h1v1h-1zM22,0h1v1h-1zM23,0h1v1h-1zM24,0h1v1h-1zM25,0h1v1h-1zM26,0h1v1h-1zM27,0h1v1h-1zM28,0h1v1h-1zM0,1h1v1h-1zM6,1h1v1h-1zM11,1h1v1h-1zM12,1h1v1h-1zM16,1h1v1h-1zM17,1h1v1h-1zM19,1h1v1h-1zM22,1h1v1h-1zM28,1h1v1h-1zM0,2h1v1h-1zM2,2h1v1h-1zM3,2h1v1h-1zM4,2h1v1h-1zM6,2h1v1h-1zM11,2h1v1h-1zM12,2h1v1h-1zM13,2h1v1h-1zM15,2h1v1h-1zM16,2h1v1h-1zM17,2h1v1h-1zM18,2h1v1h-1zM20,2h1v1h-1zM22,2h1v1h-1zM24,2h1v1h-1zM25,2h1v1h-1zM26,2h1v1h-1zM28,2h1v1h-1zM0,3h1v1h-1zM2,3h1v1h-1zM3,3h1v1h-1zM4,3h1v1h-1zM6,3h1v1h-1zM8,3h1v1h-1zM10,3h1v1h-1zM11,3h1v1h-1zM14,3h1v1h-1zM15,3h1v1h-1zM16,3h1v1h-1zM18,3h1v1h-1zM19,3h1v1h-1zM22,3h1v1h-1zM24,3h1v1h-1zM25,3h1v1h-1zM26,3h1v1h-1zM28,3h1v1h-1zM0,4h1v1h-1zM2,4h1v1h-1zM3,4h1v1h-1zM4,4h1v1h-1zM6,4h1v1h-1zM8,4h1v1h-1zM9,4h1v1h-1zM12,4h1v1h-1zM13,4h1v1h-1zM14,4h1v1h-1zM16,4h1v1h-1zM17,4h1v1h-1zM18,4h1v1h-1zM22,4h1v1h-1zM24,4h1v1h-1zM25,4h1v1h-1zM26,4h1v1h-1zM28,4h1v1h-1zM0,5h1v1h-1zM6,5h1v1h-1zM8,5h1v1h-1zM9,5h1v1h-1zM12,5h1v1h-1zM13,5h1v1h-1zM14,5h1v1h-1zM15,5h1v1h-1zM18,5h1v1h-1zM19,5h1v1h-1zM22,5h1v1h-1zM28,5h1v1h-1zM0,6h1v1h-1zM1,6h1v1h-1zM2,6h1v1h-1zM3,6h1v1h-1zM4,6h1v1h-1zM5,6h1v1h-1zM6,6h1v1h-1zM8,6h1v1h-1zM10,6h1v1h-1zM12,6h1v1h-1zM14,6h1v1h-1zM16,6h1v1h-1zM18,6h1v1h-1zM20,6h1v1h-1zM22,6h1v1h-1zM23,6h1v1h-1zM24,6h1v1h-1zM25,6h1v1h-1zM26,6h1v1h-1zM27,6h1v1h-1zM28,6h1v1h-1zM8,7h1v1h-1zM11,7h1v1h-1zM14,7h1v1h-1zM17,7h1v1h-1zM18,7h1v1h-1zM19,7h1v1h-1zM20,7h1v1h-1zM0,8h1v1h-1zM4,8h1v1h-1zM6,8h1v1h-1zM7,8h1v1h-1zM8,8h1v1h-1zM9,8h1v1h-1zM10,8h1v1h-1zM13,8h1v1h-1zM14,8h1v1h-1zM15,8h1v1h-1zM16,8h1v1h-1zM17,8h1v1h-1zM20,8h1v1h-1zM21,8h1v1h-1zM22,8h1v1h-1zM23,8h1v1h-1zM24,8h1v1h-1zM25,8h1v1h-1zM28,8h1v1h-1zM0,9h1v1h-1zM2,9h1v1h-1zM3,9h1v1h-1zM4,9h1v1h-1zM9,9h1v1h-1zM10,9h1v1h-1zM17,9h1v1h-1zM18,9h1v1h-1zM22,9h1v1h-1zM23,9h1v1h-1zM24,9h1v1h-1zM25,9h1v1h-1zM26,9h1v1h-1zM27,9h1v1h-1zM28,9h1v1h-1zM1,10h1v1h-1zM2,10h1v1h-1zM5,10h1v1h-1zM6,10h1v1h-1zM7,10h1v1h-1zM10,10h1v1h-1zM11,10h1v1h-1zM13,10h1v1h-1zM14,10h1v1h-1zM15,10h1v1h-1zM17,10h1v1h-1zM18,10h1v1h-1zM20,10h1v1h-1zM21,10h1v1h-1zM23,10h1v1h-1zM24,10h1v1h-1zM28,10h1v1h-1zM4,11h1v1h-1zM7,11h1v1h-1zM8,11h1v1h-1zM9,11h1v1h-1zM12,11h1v1h-1zM13,11h1v1h-1zM15,11h1v1h-1zM16,11h1v1h-1zM17,11h1v1h-1zM19,11h1v1h-1zM22,11h1v1h-1zM24,11h1v1h-1zM25,11h1v1h-1zM27,11h1v1h-1zM28,11h1v1h-1zM2,12h1v1h-1zM3,12h1v1h-1zM5,12h1v1h-1zM6,12h1v1h-1zM9,12h1v1h-1zM13,12h1v1h-1zM17,12h1v1h-1zM19,12h1v1h-1zM20,12h1v1h-1zM21,12h1v1h-1zM27,12h1v1h-1zM1,13h1v1h-1zM2,13h1v1h-1zM4,13h1v1h-1zM5,13h1v1h-1zM7,13h1v1h-1zM8,13h1v1h-1zM9,13h1v1h-1zM10,13h1v1h-1zM12,13h1v1h-1zM13,13h1v1h-1zM14,13h1v1h-1zM16,13h1v1h-1zM17,13h1v1h-1zM18,13h1v1h-1zM22,13h1v1h-1zM23,13h1v1h-1zM24,13h1v1h-1zM25,13h1v1h-1zM26,13h1v1h-1zM27,13h1v1h-1zM28,13h1v1h-1zM1,14h1v1h-1zM3,14h1v1h-1zM4,14h1v1h-1zM5,14h1v1h-1zM6,14h1v1h-1zM7,14h1v1h-1zM9,14h1v1h-1zM12,14h1v1h-1zM16,14h1v1h-1zM18,14h1v1h-1zM21,14h1v1h-1zM22,14h1v1h-1zM25,14h1v1h-1zM26,14h1v1h-1zM28,14h1v1h-1zM0,15h1v1h-1zM1,15h1v1h-1zM2,15h1v1h-1zM3,15h1v1h-1zM4,15h1v1h-1zM7,15h1v1h-1zM9,15h1v1h-1zM11,15h1v1h-1zM14,15h1v1h-1zM17,15h1v1h-1zM18,15h1v1h-1zM19,15h1v1h-1zM20,15h1v1h-1zM23,15h1v1h-1zM24,15h1v1h-1zM27,15h1v1h-1zM28,15h1v1h-1zM0,16h1v1h-1zM2,16h1v1h-1zM3,16h1v1h-1zM4,16h1v1h-1zM6,16h1v1h-1zM7,16h1v1h-1zM8,16h1v1h-1zM9,16h1v1h-1zM10,16h1v1h-1zM11,16h1v1h-1zM12,16h1v1h-1zM13,16h1v1h-1zM14,16h1v1h-1zM15,16h1v1h-1zM16,16h1v1h-1zM17,16h1v1h-1zM20,16h1v1h-1zM21,16h1v1h-1zM27,16h1v1h-1zM0,17h1v1h-1zM1,17h1v1h-1zM2,17h1v1h-1zM4,17h1v1h-1zM7,17h1v1h-1zM8,17h1v1h-1zM10,17h1v1h-1zM12,17h1v1h-1zM20,17h1v1h-1zM21,17h1v1h-1zM22,17h1v1h-1zM23,17h1v1h-1zM24,17h1v1h-1zM25,17h1v1h-1zM27,17h1v1h-1zM28,17h1v1h-1zM2,18h1v1h-1zM4,18h1v1h-1zM5,18h1v1h-1zM6,18h1v1h-1zM7,18h1v1h-1zM9,18h1v1h-1zM13,18h1v1h-1zM14,18h1v1h-1zM15,18h1v1h-1zM18,18h1v1h-1zM22,18h1v1h-1zM23,18h1v1h-1zM26,18h1v1h-1zM28,18h1v1h-1zM3,19h1v1h-1zM4,19h1v1h-1zM7,19h1v1h-1zM8,19h1v1h-1zM9,19h1v1h-1zM13,19h1v1h-1zM15,19h1v1h-1zM16,19h1v1h-1zM17,19h1v1h-1zM20,19h1v1h-1zM22,19h1v1h-1zM24,19h1v1h-1zM27,19h1v1h-1zM28,19h1v1h-1zM0,20h1v1h-1zM1,20h1v1h-1zM6,20h1v1h-1zM10,20h1v1h-1zM11,20h1v1h-1zM12,20h1v1h-1zM13,20h1v1h-1zM17,20h1v1h-1zM19,20h1v1h-1zM20,20h1v1h-1zM21,20h1v1h-1zM22,20h1v1h-1zM23,20h1v1h-1zM24,20h1v1h-1zM25,20h1v1h-1zM28,20h1v1h-1zM8,21h1v1h-1zM13,21h1v1h-1zM14,21h1v1h-1zM16,21h1v1h-1zM18,21h1v1h-1zM20,21h1v1h-1zM24,21h1v1h-1zM28,21h1v1h-1zM0,22h1v1h-1zM1,22h1v1h-1zM2,22h1v1h-1zM3,22h1v1h-1zM4,22h1v1h-1zM5,22h1v1h-1zM6,22h1v1h-1zM8,22h1v1h-1zM9,22h1v1h-1zM10,22h1v1h-1zM11,22h1v1h-1zM16,22h1v1h-1zM17,22h1v1h-1zM19,22h1v1h-1zM20,22h1v1h-1zM22,22h1v1h-1zM24,22h1v1h-1zM25,22h1v1h-1zM26,22h1v1h-1zM28,22h1v1h-1zM0,23h1v1h-1zM6,23h1v1h-1zM10,23h1v1h-1zM11,23h1v1h-1zM14,23h1v1h-1zM17,23h1v1h-1zM18,23h1v1h-1zM20,23h1v1h-1zM24,23h1v1h-1zM27,23h1v1h-1zM28,23h1v1h-1zM0,24h1v1h-1zM2,24h1v1h-1zM3,24h1v1h-1zM4,24h1v1h-1zM6,24h1v1h-1zM8,24h1v1h-1zM10,24h1v1h-1zM11,24h1v1h-1zM13,24h1v1h-1zM14,24h1v1h-1zM15,24h1v1h-1zM16,24h1v1h-1zM18,24h1v1h-1zM19,24h1v1h-1zM20,24h1v1h-1zM21,24h1v1h-1zM22,24h1v1h-1zM23,24h1v1h-1zM24,24h1v1h-1zM25,24h1v1h-1zM27,24h1v1h-1zM28,24h1v1h-1zM0,25h1v1h-1zM2,25h1v1h-1zM3,25h1v1h-1zM4,25h1v1h-1zM6,25h1v1h-1zM9,25h1v1h-1zM12,25h1v1h-1zM17,25h1v1h-1zM18,25h1v1h-1zM19,25h1v1h-1zM21,25h1v1h-1zM27,25h1v1h-1zM0,26h1v1h-1zM2,26h1v1h-1zM3,26h1v1h-1zM4,26h1v1h-1zM6,26h1v1h-1zM10,26h1v1h-1zM11,26h1v1h-1zM12,26h1v1h-1zM13,26h1v1h-1zM14,26h1v1h-1zM15,26h1v1h-1zM18,26h1v1h-1zM21,26h1v1h-1zM25,26h1v1h-1zM26,26h1v1h-1zM27,26h1v1h-1zM28,26h1v1h-1zM0,27h1v1h-1zM6,27h1v1h-1zM14,27h1v1h-1zM15,27h1v1h-1zM16,27h1v1h-1zM19,27h1v1h-1zM20,27h1v1h-1zM21,27h1v1h-1zM24,27h1v1h-1zM25,27h1v1h-1zM27,27h1v1h-1zM28,27h1v1h-1zM0,28h1v1h-1zM1,28h1v1h-1zM2,28h1v1h-1zM3,28h1v1h-1zM4,28h1v1h-1zM5,28h1v1h-1zM6,28h1v1h-1zM8,28h1v1h-1zM9,28h1v1h-1zM10,28h1v1h-1zM11,28h1v1h-1zM13,28h1v1h-1zM14,28h1v1h-1zM19,28h1v1h-1zM20,28h1v1h-1zM21,28h1v1h-1zM22,28h1v1h-1zM24,28h1v1h-1zM25,28h1v1h-1zM27,28h1v1h-1z" fill="#0F1222" /></svg></div><div className="qrcap">Telefon kamerasi bilan skanerlang</div></div>
    <div>
      <h3 className="lum">Android ilova 1 daqiqada o&apos;rnatiladi</h3>
      <div className="sub">Play Market&apos;ga chiqish arafasida — hozir test bosqichida. Ungacha xodim <b>clinicuk24.com/ilova</b> sahifasidan APK faylni to&apos;g&apos;ridan-to&apos;g&apos;ri o&apos;rnatadi.</div>
      <ol className="isteps" id="isteps">
        <li><b>Yuklab oling</b>«Android uchun yuklab olish» tugmasi</li>
        <li><b>Ruxsat bering</b>«Noma&apos;lum manbalar» — bir martalik</li>
        <li><b>Play Protect</b>«Batafsil» → «Baribir o&apos;rnatish»</li>
        <li><b>Kiring</b>Korxona bergan login va parol</li>
      </ol>
      <div className="ibtns"><ApkButton /><span className="soon">▶ Play Market <i>tez orada</i></span><a className="cap" href="/ilova#iphone">iPhone: PWA</a></div>
      <div className="iver">Android 7.0+ · Bepul · versiya va hajm sahifada avtomatik ko&apos;rsatiladi</div>
    </div>
  </div>
</section>


<section className="chapter wrap" id="map" data-acc="teal">
  <div className="eyebrow rv">Live xarita</div>
  <h2 className="lum rv" style={{"marginTop":"20px"} as CSSProperties}>Kim ish joyida —<br />xaritada ko&apos;rinadi.</h2>
  <div className="scene rv">
    <div className="cap-line"><b>Live xarita · Bosh ofis geozonasi</b><span id="mapCnt">Geozonada: 2 · Tashqarida: 1</span></div>
    <div className="mapst" id="mapSc">
      <svg viewBox="0 0 996 400" preserveAspectRatio="xMidYMid slice">
        <path className="road" d="M-20 120 H1020" /><path className="road" d="M-20 300 C300 290 500 330 1020 280" />
        <path className="road" d="M250 -20 V420" /><path className="road" d="M700 -20 C690 150 720 260 690 420" />
        <path className="road2" d="M-20 210 H1020" /><path className="road2" d="M480 -20 V420" /><path className="road2" d="M880 -20 V420" /><path className="road2" d="M80 -20 V420" />
        <circle className="fence" cx="430" cy="200" r="120" />
        <text className="fence-l" x="430" y="70" textAnchor="middle">Geozona · 150 m</text>
      </svg>
      <span className="pin in" style={{"left":"40%","top":"45%"} as CSSProperties}>AU</span>
      <span className="pin in" style={{"left":"47%","top":"58%"} as CSSProperties}>GN</span>
      <span className="pin out" style={{"left":"80%","top":"72%"} as CSSProperties}>SY</span>
      <span className="pin mv" id="pinMT" style={{"left":"12%","top":"80%"} as CSSProperties}>MT</span>
      <div className="toast" id="mToast" style={{"top":"20px"} as CSSProperties}><b>Malika Tursunova geozonaga kirdi</b>07:52 · selfi tasdiqlandi ✓</div>
      <div className="toast" id="mToast2" style={{"top":"84px"} as CSSProperties}><b>Sardor Yo&apos;ldoshev geozonadan tashqarida</b>Belgilash qabul qilinmadi</div>
      <div className="legend"><span><i style={{"background":"var(--ok)"} as CSSProperties}></i>geozonada</span><span><i style={{"background":"var(--miss)"} as CSSProperties}></i>tashqarida</span><span><i style={{"background":"var(--h-blue)"} as CSSProperties}></i>yo&apos;lda</span></div>
    </div>
  </div>
</section>

<section className="chapter wrap" id="shifts" data-acc="sky">
  <div className="eyebrow rv">Smena birjasi</div>
  <h2 className="lum rv" style={{"marginTop":"20px"} as CSSProperties}>Bo&apos;sh smena birjaga chiqadi.<br />Xodim Telegram&apos;da oladi.</h2>
  <div className="scene rv" id="xSc">
    <div className="xch">
      <div className="grid7" id="g7"></div>
      <div className="wire" id="wire"><svg viewBox="0 0 120 200" preserveAspectRatio="none"><path id="wp" d="M0 100 C 40 100, 80 100, 120 100" /></svg>
        <span className="spark" id="spk" style={{"offsetPath":"path('M0 100 C 40 100, 80 100, 120 100')"} as CSSProperties}></span></div>
      <div className="tgphone"><div className="bar2"><i>S+</i>StaffPlusPRO bot</div>
        <div className="bub" id="xb1"><b>Bo&apos;sh smena</b><br />Shanba · 08:00–20:00 · Sex<div className="acts"><span id="xTake">Olaman</span><span>Yo&apos;q</span></div></div>
        <div className="bub me" id="xb2">Olaman</div>
        <div className="bub" id="xb3"><b>Tasdiqlandi ✓</b><br />Grafigingizga qo&apos;shildi.</div>
      </div>
    </div>
  </div>
</section>

<section className="chapter wrap" id="terminal" data-acc="coral">
  <div className="eyebrow rv">Terminal nazorati</div>
  <h2 className="lum rv" style={{"marginTop":"20px"} as CSSProperties}>Svet yoki internet uzilsa,<br />darhol bilasiz.</h2>
  <div className="scene rv">
    <div className="tstage" id="tSc">
      <svg className="links" viewBox="0 0 996 340" preserveAspectRatio="none">
        <path className="ln" d="M232 170 H420" /><path className="ln" d="M576 170 H782" />
        <path className="pk" id="pk1" d="M232 170 H420" /><path className="pk off" id="pk2" d="M576 170 H782" />
      </svg>
      <div className="dev2" id="dev"><span className="led"></span><div className="scr2"><div className="ring"></div></div>
        <div className="lbl">Kirish terminali<small>Face ID · asosiy eshik</small></div><div className="icons"><span>⚡ Svet</span><span>Wi-Fi</span></div></div>
      <div className="core2" id="core"><b>StaffPlusPRO</b><small>terminallarni kuzatadi</small><div className="watch" id="watch">aloqa: barqaror</div></div>
      <div className="phone3"><div className="time" id="ptime">09:14</div>
        <div className="note n1" id="nOff"><div className="src">StaffPlusPRO bot · hozir</div><b>⚠️ Terminal bilan aloqa uzildi</b>Kirish terminali bir necha daqiqadan beri offline. Elektr va internetni tekshiring.</div>
        <div className="note n2" id="nOn"><div className="src">StaffPlusPRO bot · hozir</div><b>✅ Terminal aloqasi tiklandi</b>Kirish terminali yana online.</div>
      </div>
      <div className="cue" id="cue">Terminal ishlayapti</div>
    </div>
  </div>
</section>
<section className="chapter wrap" id="setup" data-acc="orange">
  <div className="eyebrow rv">Terminal o&apos;rnatish</div>
  <h2 className="lum rv" style={{"marginTop":"20px"} as CSSProperties}>1–2 ta terminal yetarli.<br />O&apos;rnatish — bepul.</h2>
  <div className="scene rv" id="setSc">
    <div className="setup">
      <span className="conn" style={{"left":"calc(16.6% + 60px)","width":"calc(33.3% - 120px)"} as CSSProperties}><i></i></span>
      <span className="conn" style={{"left":"calc(50% + 60px)","width":"calc(33.3% - 120px)"} as CSSProperties}><i style={{"animationDelay":"-1.1s"} as CSSProperties}></i></span>
      <div className="node3"><div className="box3"><div className="facebox" id="fbx"></div></div><b>Face ID terminal</b><small>Hikvision</small></div>
      <div className="node3"><div className="box3" style={{"fontFamily":"var(--head)","color":"var(--ink)","fontSize":"13px"} as CSSProperties}>StaffPlusPRO</div><b>Sozlash va ulash</b><small>muhandislarimiz bajaradi</small></div>
      <div className="node3"><div className="box3"><div className="door" id="door"></div></div><b>Eshik yoki turniket</b><small>yuz tanilsa ochiladi</small></div>
    </div>
    <div className="facts"><div><b>0 so&apos;m</b>o&apos;rnatish va sozlash — obuna to&apos;langanda</div><div><b>1–2 ta</b>terminal ko&apos;pchilik korxonaga yetarli</div><div><b>Shart emas</b>terminalsiz ham: telefon orqali GPS + selfi</div></div>
  </div>
</section>



<section className="chapter wrap" data-acc="orange">
  <div className="eyebrow rv">Xodim so&apos;rovlari</div>
  <h2 className="lum rv" style={{"marginTop":"20px"} as CSSProperties}>Kechikdi, kasal, ta&apos;tilda.<br />Qog&apos;ozsiz va izi bilan.</h2>
  <div className="field">
    <div className="tile rv"><div className="inst"><div className="chip">&quot;Tirbandlik, 15 daqiqa&quot; → rahbarga</div></div><p>Kechikish xabari</p></div>
    <div className="tile rv"><div className="inst"><div className="chip">Kasallik · 3 kun · <span style={{"color":"var(--late)"} as CSSProperties}>kutilmoqda</span></div></div><p>Kasallik so&apos;rovi</p></div>
    <div className="tile rv"><div className="inst"><div className="chip">12–16 dekabr · Ta&apos;til · <span style={{"color":"var(--ok)"} as CSSProperties}>tasdiqlandi</span></div></div><p>Ta&apos;til so&apos;rovi</p></div>
    <div className="tile rv"><div className="inst"><div className="chip">Smena: 08:00 ⇄ 20:00 · <span style={{"color":"var(--ok)"} as CSSProperties}>tasdiqlandi</span></div></div><p>Smena almashish</p></div>
    <div className="tile rv"><div className="inst"><div className="chip">KPI +300 000 · Avans −500 000</div></div><p>KPI, jarima va avans</p></div>
  </div>
</section>

<section className="chapter wrap" data-acc="pink">
  <div className="eyebrow rv">Sizning brendingiz</div>
  <h2 className="lum rv" style={{"marginTop":"20px"} as CSSProperties}>Sizning nomingiz. Sizning rangingiz.<br />Alohida kabinet.</h2>
  <div className="browser rv">
    <div className="bstrip"><i></i><i></i><i></i></div>
    <div className="stage" id="stage">
      <div className="app">
        <div className="side"><div className="lg"><i></i>Sizning kompaniya</div><p className="on"></p><p></p><p></p><p></p><p></p><p></p></div>
        <div className="main"><h4>Dashboard</h4><div className="cards"><div>Kelgan<b>184</b></div><div>Kechikkan<b>12</b></div><div>Ta&apos;tilda<b>9</b></div></div><div className="tbl"></div></div>
      </div>
      <div className="ctl" style={{"left":"40px","top":"70px"} as CSSProperties}><div className="t">Asosiy rang</div>
        <div className="sw" id="sw"><i className="sel" data-c="#0ea5e9" style={{"background":"#0ea5e9"} as CSSProperties}></i><i data-c="#10b981" style={{"background":"#10b981"} as CSSProperties}></i><i data-c="#f43f5e" style={{"background":"#f43f5e"} as CSSProperties}></i><i data-c="#f59e0b" style={{"background":"#f59e0b"} as CSSProperties}></i></div></div>
      <div className="ctl" style={{"right":"40px","top":"120px","width":"170px"} as CSSProperties}><div className="t">Kompaniya nomi</div><div style={{"color":"var(--ink)"} as CSSProperties}>Sizning kompaniya</div></div>
      <div className="ctl" style={{"left":"60px","bottom":"50px","width":"150px"} as CSSProperties}><div className="t">Logotip</div><div style={{"height":"36px","border":"1px dashed var(--edge)","borderRadius":"8px","display":"grid","placeItems":"center","color":"var(--muted)"} as CSSProperties}>logo.png</div></div>
    </div>
  </div>
</section>

<section className="chapter wrap" id="start3" data-acc="lime">
  <div className="eyebrow rv">Ishga tushirish</div>
  <h2 className="lum rv" style={{"marginTop":"20px"} as CSSProperties}>Uch qadam.<br />Qolganini o&apos;zimiz qilamiz.</h2>
  <div className="scene rv">
    <div className="steps3" id="stSc">
      <div className="track3" style={{"display":"none"} as CSSProperties}><i id="trk3"></i></div>
      <div className="st3" id="st1"><div className="vis"><div className="fl">Kompaniya: <span>&nbsp;Sharq Tekstil</span></div><div className="fl">Xodimlar: <span>&nbsp;48</span></div><div className="fl">Telefon: <span>&nbsp;+998 90 ••• •• ••</span></div></div><div className="num">01</div><h4>Ariza qoldirasiz</h4></div>
      <div className="st3" id="st2"><div className="vis"><div className="big3"><span id="emp3">0</span><small>xodim ro&apos;yxatdan yuklandi</small></div></div><div className="num">02</div><h4>Xodimlar yuklanadi</h4></div>
      <div className="st3" id="st3"><div className="vis"><div className="led3"><i></i><span id="led3t">Terminal ulanmoqda…</span></div></div><div className="num">03</div><h4>Terminal ulanadi</h4></div>
    </div>
  </div>
</section>

<section className="chapter wrap" id="price" data-acc="mint">
  <div className="eyebrow rv">Narx</div>
  <h2 className="lum rv" style={{"marginTop":"20px"} as CSSProperties}>Bitta oddiy narx.<br />Yashirin to&apos;lovsiz.</h2>
  <div className="price rv">
    <div className="lab">Xodimlaringiz soni</div>
    <div className="cnt"><span id="pN">20</span> nafar</div>
    <input className="rng" id="rng" type="range" min="1" max="200" defaultValue="20" aria-label="Xodimlar soni" />
    <div className="scale"><span style={{"left":"0"} as CSSProperties}>1</span><span style={{"left":"24.6%"} as CSSProperties}>50</span><span style={{"left":"49.7%"} as CSSProperties}>100</span><span style={{"left":"100%"} as CSSProperties}>200+</span></div>
    <div className="amount"><div className="v" id="pV">600 000 so&apos;m</div><div className="u" id="pU">oyiga · 1–50 xodim</div></div>
    <a className="cap" id="pCta" href="/boshlash" style={{"marginTop":"8px"} as CSSProperties}>14 kun bepul sinash</a>
    <div className="incl"><span>Barcha imkoniyatlar</span><span>Mobil ilova</span><span>Telegram bot</span><span>Excel hisobotlar</span><span>Terminal o&apos;rnatish bepul</span></div>
  </div>
</section>

<section className="chapter wrap" id="faq" data-acc="pink">
  <div className="eyebrow rv">Savollar</div>
  <h2 className="lum rv" style={{"marginTop":"20px"} as CSSProperties}>Ko&apos;p so&apos;raladigan savollar</h2>
  <div className="faq rv">
    <details open><summary>Face ID terminal majburiymi?</summary><p>Yo&apos;q. Xodimlar telefon orqali GPS geozona va selfi bilan belgilashi mumkin. Terminal kerak bo&apos;lsa, Hikvision Face ID qurilmasi ulanadi.</p></details>
    <details><summary>Svet yoki internet uzilsa nima bo&apos;ladi?</summary><p>StaffPlusPRO terminal bilan aloqa uzilganini aniqlab, mas&apos;ul shaxsga Telegram orqali darhol xabar yuboradi. Aloqa tiklanganda ham xabar keladi. Bu vaqtda xodimlar mobil ilova orqali belgilashi mumkin.</p></details>
    <details><summary>1C bilan ishlaydimi?</summary><p>T-13 tabelni 1C:ZUP uchun mos Excel formatida bir tugmada yuklab olasiz. Haftalik va oylik davomat hamda hisoblangan maosh ham Excel&apos;da.</p></details>
    <details><summary>iPhone uchun ilova bormi?</summary><p>Ha — PWA. App Store shart emas: Safari&apos;da sahifani ochib, &quot;Bosh ekranga qo&apos;shish&quot; ni bosasiz. Android uchun — APK ilova (clinicuk24.com/ilova), Play Market versiyasi test bosqichida.</p></details>
    <details><summary>Ma&apos;lumotlarni kim ko&apos;radi?</summary><p>Har bir rol faqat o&apos;ziga tegishli ma&apos;lumotni ko&apos;radi: direktor — butun korxonani, bo&apos;lim boshlig&apos;i — o&apos;z bo&apos;limini, xodim — faqat o&apos;zini. Har bir o&apos;zgarish audit jurnalida saqlanadi.</p></details>
    <details><summary>14 kunlik sinovda nima bor?</summary><p>Barcha imkoniyatlar to&apos;liq ochiq. Ariza qoldirasiz — menejer kabinetingizni ochib beradi va sozlashda yordam beradi.</p></details>
  </div>
</section>

<section className="closing wrap">
  <h2 className="lum rv" style={{"fontWeight":"400"} as CSSProperties}>Bugundan boshlang.</h2>
  <div className="choices">
    <a className="choice rv" href="/boshlash"><span className="cl" style={{"left":"16px","top":"16px"} as CSSProperties}></span><span className="cl" style={{"right":"16px","top":"16px"} as CSSProperties}></span><span className="cl" style={{"left":"16px","bottom":"16px"} as CSSProperties}></span><span className="cl" style={{"right":"16px","bottom":"16px"} as CSSProperties}></span>
      <div className="emb">14</div><h3 className="lum">14 kunlik sinov</h3><p>Ariza qoldiring — kabinetingizni ochib beramiz.</p></a>
    <a className="choice rv" href="/boshlash#demo"><span className="cl" style={{"left":"16px","top":"16px"} as CSSProperties}></span><span className="cl" style={{"right":"16px","top":"16px"} as CSSProperties}></span><span className="cl" style={{"left":"16px","bottom":"16px"} as CSSProperties}></span><span className="cl" style={{"right":"16px","bottom":"16px"} as CSSProperties}></span>
      <div className="emb">▶</div><h3 className="lum">Demo ko&apos;rish</h3><p>Mutaxassis tizimni 20 daqiqada ko&apos;rsatadi.</p></a>
  </div>
  <div style={{"marginTop":"95px"} as CSSProperties}><a className="cap" href={SUPPORT_BOT_URL} target="_blank" rel="noopener noreferrer">Telegram&apos;da yozing</a></div>
</section>
    </>
  );
}

export const LandingMarkup = memo(LandingMarkupImpl);
