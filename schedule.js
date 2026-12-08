// جدول زمانی مترو تبریز - خط ۱ (جدول رسمی، به‌روزرسانی ۳۱ شهریور ۱۴۰۴)
(() => {
  const stations = [
    "ائل‌گولی", "سهند", "امام رضا (ع)", "خیام", "۲۹ بهمن", "استاد شهریار", "دانشگاه", "ابرسان",
    "سالار ملی (قطب)", "شهید بهشتی (ره)", "میدان ساعت", "میدان کهن", "قونقا", "گازران", "لاله",
    "امام حسین (ع)", "شهید باکری", "نور"
  ];
  // دقیقه بین ایستگاه‌های متوالی (جمعاً ۳۵ دقیقه)
  const SEG = [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 2, 2, 2, 2, 2, 2];
  const t = (h, m) => h * 60 + m;
  // [اولین حرکت، آخرین حرکت، فاصله] به دقیقه، از ایستگاه ابتدای مسیر.
  // برای ساعت اوج یا جمعه‌ها بازه‌ی جدید اضافه کنید.
  const TOWARD_NUR = [[t(5, 55), t(20, 40), 15]];   // از ائل‌گولی
  const TOWARD_GOLI = [[t(6, 15), t(21, 15), 15]];  // از نور

  const off = [0]; SEG.forEach(s => off.push(off[off.length - 1] + s));

  // خروجی: زمان‌ها بر حسب ثانیه از نیمه‌شب
  function nextTrains(from, to, nowSec, n = 3) {
    const toNur = to > from;
    const at = i => toNur ? off[i] : off[17] - off[i];
    const deps = [];
    for (const [a, b, s] of toNur ? TOWARD_NUR : TOWARD_GOLI) for (let x = a; x <= b; x += s) deps.push(x);
    deps.sort((p, q) => p - q);
    const trains = deps
      .map(d => ({ dep: (d + at(from)) * 60, arr: (d + at(to)) * 60 }))
      .filter(x => x.dep >= nowSec)
      .slice(0, n);
    return { to_nur: toNur, first_tomorrow: (deps[0] + at(from)) * 60, trains };
  }
  window.Schedule = { stations, nextTrains };
})();
