/* Taj City — Resident Satisfaction & Sustainability dataset (SIMULATED).
 * No client survey, CRM or sustainability data was supplied. Every figure below is a
 * simulated placeholder, labelled "Simulated readings" on screen, to be replaced with
 * actual client data. City-wide headline KPIs are set exactly in CONFIG.city; community
 * figures are chosen so their weighted averages match the city values.
 * Infrastructure that has not been confirmed is listed in CONFIG.infrastructure with a
 * status flag and can be switched on/off or edited here without touching the app code.
 */
(function () {
  'use strict';
  var D = window.TAJ_DATA;

  /* ================= CONFIG (edit here) ================= */
  var CONFIG = {
    // households per community — weights for survey and waste averages (unconfirmed)
    households: { 'taj-sultan': 1250, 'park-residence': 1100, 'shalya': 900, 'elect': 850, 'origami': 800, 'clubside': 700 },
    sat: {
      city: { index: 88, resolution: 94, responseMin: 24, sla: 96, open: 18, nps: 52 },
      targets: { index: 90, resolution: 92, responseMin: 30, sla: 95, nps: 50 }
    },
    sus: {
      city: { index: 87, energy: 14.8, water: 18.5, carbon: 12.4, recycling: 42, irrigation: 92, renewable: 8.2, reuse: 35, lighting: 28 },
      targets: { index: 85, energy: 12, water: 15, carbon: 12, recycling: 50, irrigation: 90, renewable: 10, reuse: 40, lighting: 25 },
      // assumed conversion factors (replace with client values)
      gridFactor: 0.47,          // kg CO2e per kWh (assumed national grid average)
      tariffKwh: 2.0,            // EGP per kWh (assumed blended tariff)
      tariffM3: 7.0,             // EGP per m³ (assumed)
      landfillFeeT: 450,         // EGP per tonne avoided (assumed)
      luminaireKw: 0.12, lightingHours: 11
    },
    // infrastructure not yet confirmed by the client — set enabled:false to hide its effect/labels
    infrastructure: [
      { key: 'pv', label: 'Rooftop solar PV (clubhouses, gates, services)', spec: '480 kWp', status: 'Unconfirmed', enabled: true, feeds: 'Renewable energy contribution' },
      { key: 'tse', label: 'Treated wastewater (TSE) for irrigation', spec: '1,200 m³/day', status: 'Unconfirmed', enabled: true, feeds: 'Water reuse rate' },
      { key: 'led', label: 'LED streetlights with night dimming', spec: '1,200 luminaires', status: 'Assumed', enabled: true, feeds: 'Street lighting energy savings' },
      { key: 'smartIrr', label: 'Weather-based smart irrigation controllers', spec: '20 zones', status: 'Assumed', enabled: true, feeds: 'Irrigation efficiency' },
      { key: 'waste', label: 'Source-sorted waste & green-waste composting', spec: 'Contractor TBC', status: 'Unconfirmed', enabled: true, feeds: 'Waste recycling rate' },
      { key: 'bms', label: 'Smart meters on public buildings (BMS)', spec: '36 meters', status: 'Unconfirmed', enabled: true, feeds: 'Energy savings' }
    ]
  };

  /* ================= helpers ================= */
  var ids = D.communities.map(function (c) { return c.id; });
  var hh = CONFIG.households, hhTotal = ids.reduce(function (s, id) { return s + hh[id]; }, 0);
  function seedRng(seed) { var a = 0; for (var i = 0; i < seed.length; i++) a = (a * 31 + seed.charCodeAt(i)) | 0; return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var R = seedRng('taj-insights-' + D.meta.snapshotDate);
  function r1(v) { return Math.round(v * 10) / 10; }
  // largest-remainder split of an integer total by weights
  function split(total, w) {
    var s = w.reduce(function (a, b) { return a + b; }, 0), raw = w.map(function (x) { return total * x / s; });
    var out = raw.map(Math.floor), left = total - out.reduce(function (a, b) { return a + b; }, 0);
    raw.map(function (x, i) { return [x - Math.floor(x), i]; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, left).forEach(function (p) { out[p[1]]++; });
    return out;
  }
  // 12 months ending with the snapshot month
  var sd = D.meta.snapshotDate.split('-').map(Number), months = [];
  for (var k = 11; k >= 0; k--) { var dt = new Date(Date.UTC(sd[0], sd[1] - 1 - k, 1)); months.push({ m: dt.getUTCMonth(), label: dt.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' }) + (dt.getUTCMonth() === 0 || k === 11 ? ' ' + String(dt.getUTCFullYear()).slice(2) : '') }); }
  // series of 12 values with a given mean, rising from (mean - spread) to (mean + spread)
  function ramp(mean, spread, wobble) { return months.map(function (_, i) { return r1(mean - spread + 2 * spread * i / 11 + (wobble ? (R() - 0.5) * wobble : 0)); }); }
  function meanFix(arr, mean) { var d = mean - arr.reduce(function (a, b) { return a + b; }, 0) / arr.length; return arr.map(function (v) { return r1(v + d); }); }

  /* ================= Resident satisfaction ================= */
  var SERVICES = [
    { key: 'security', name: 'Security' }, { key: 'utilities', name: 'Utilities' }, { key: 'maintenance', name: 'Maintenance' },
    { key: 'landscaping', name: 'Landscaping' }, { key: 'cleanliness', name: 'Cleanliness' }, { key: 'lighting', name: 'Street lighting' },
    { key: 'facilities', name: 'Community facilities' }
  ];
  var satC = {
    //                index res  resp sla open nps   security utilities maintenance landscaping cleanliness lighting facilities
    'taj-sultan':     [90, 95, 22, 97, 3, 56,  [93, 90, 86, 91, 89, 92, 88]],
    'park-residence': [86, 92, 27, 95, 4, 48,  [90, 85, 81, 87, 86, 89, 84]],
    'shalya':         [89, 96, 21, 97, 2, 54,  [92, 89, 87, 90, 88, 91, 86]],
    'elect':          [91, 97, 19, 98, 2, 60,  [94, 91, 88, 93, 90, 93, 89]],
    'origami':        [84, 90, 30, 93, 5, 42,  [88, 83, 78, 85, 82, 87, 80]],
    'clubside':       [87, 94, 25, 96, 2, 51,  [91, 87, 84, 89, 87, 90, 85]]
  };
  var satBy = {};
  ids.forEach(function (id) {
    var a = satC[id], s = {};
    SERVICES.forEach(function (sv, i) { s[sv.key] = a[6][i]; });
    satBy[id] = { index: a[0], resolution: a[1], responseMin: a[2], sla: a[3], open: a[4], nps: a[5], services: s };
  });
  var cityServices = {};
  SERVICES.forEach(function (sv) { cityServices[sv.key] = r1(ids.reduce(function (s, id) { return s + satBy[id].services[sv.key] * hh[id]; }, 0) / hhTotal); });

  var cityIdx = meanFix(ramp(85.9, 2.4, 0.5), 85.9); cityIdx[11] = CONFIG.sat.city.index;
  var cityNps = ramp(46.5, 5.5, 1.2).map(Math.round); cityNps[11] = CONFIG.sat.city.nps;
  var received = [62, 58, 60, 55, 57, 52, 54, 50, 48, 49, 46, 44];
  var cityRes = ramp(91.6, 2.2, 0.6); cityRes[11] = CONFIG.sat.city.resolution;
  var cityResp = ramp(28, -3.6, 1.2).map(Math.round); cityResp[11] = CONFIG.sat.city.responseMin;
  // complaint categories over the last 30 days (city) mapped to services
  var CAT = { maintenance: 12, utilities: 8, cleanliness: 7, landscaping: 6, facilities: 5, security: 3, lighting: 3 }; // = 44 (received this month)
  var catByC = {}; ids.forEach(function (id) { catByC[id] = {}; });
  Object.keys(CAT).forEach(function (key) {
    var n = split(CAT[key], ids.map(function (id) { return hh[id] * (100 - satBy[id].services[key]); }));
    ids.forEach(function (id, i) { catByC[id][key] = n[i]; });
  });
  var catRes = { maintenance: 91, utilities: 95, cleanliness: 97, landscaping: 96, facilities: 92, security: 98, lighting: 94 };
  var catResp = { maintenance: 31, utilities: 26, cleanliness: 18, landscaping: 22, facilities: 27, security: 12, lighting: 20 };
  var monthly = {};
  ids.forEach(function (id) {
    var c = satBy[id], share = hh[id] / hhTotal, d = c.index - CONFIG.sat.city.index, dn = c.nps - CONFIG.sat.city.nps;
    var rc = split(received.reduce(function (a, b) { return a + b; }, 0), [1]).length && received.map(function (v, i) { return Math.max(1, Math.round(v * share * (0.85 + R() * 0.3))); });
    rc[11] = ids.indexOf(id) < 6 ? Object.keys(CAT).reduce(function (s, key) { return s + catByC[id][key]; }, 0) : rc[11];
    monthly[id] = {
      index: cityIdx.map(function (v, i) { return i === 11 ? c.index : r1(v + d + (R() - 0.5) * 0.8); }),
      nps: cityNps.map(function (v, i) { return i === 11 ? c.nps : Math.round(v + dn + (R() - 0.5) * 3); }),
      received: rc,
      resolution: cityRes.map(function (v, i) { return i === 11 ? c.resolution : r1(Math.min(99.5, v + (c.resolution - CONFIG.sat.city.resolution) + (R() - 0.5))); }),
      responseMin: cityResp.map(function (v, i) { return i === 11 ? c.responseMin : Math.round(v + (c.responseMin - CONFIG.sat.city.responseMin) + (R() - 0.5) * 3); })
    };
  });
  monthly.city = { index: cityIdx, nps: cityNps, received: received, resolution: cityRes, responseMin: cityResp };

  var TITLES = {
    maintenance: ['AC unit not cooling', 'Water leak under sink', 'Door lock jammed', 'Elevator out of service', 'Façade crack reported'],
    utilities: ['Low water pressure', 'Electricity meter fault', 'Short power interruption', 'Smart meter not reporting'],
    cleanliness: ['Bins not emptied', 'Litter in shared garden', 'Stairwell cleaning missed'],
    landscaping: ['Dry patch in park lawn', 'Tree branch over walkway', 'Sprinkler spraying path'],
    facilities: ['Gym equipment broken', 'Pool heater fault', 'Kids area gate broken'],
    security: ['Visitor access delay at gate', 'Patrol not seen overnight'],
    lighting: ['Streetlight out on internal road', 'Park lights flickering']
  };
  var STATUS = ['Assigned', 'In progress', 'Awaiting parts', 'Technician on site'];
  var openList = [], seq = 2400;
  ids.forEach(function (id) {
    var n = satBy[id].open, w = Object.keys(CAT).map(function (key) { return CAT[key] * (100 - satBy[id].services[key]); });
    var keys = Object.keys(CAT);
    for (var i = 0; i < n; i++) {
      var x = R() * w.reduce(function (a, b) { return a + b; }, 0), j = 0; while ((x -= w[j]) > 0) j++;
      var key = keys[j], t = TITLES[key];
      openList.push({ id: 'CMP-' + (seq += 3 + Math.floor(R() * 9)), community: id, category: key, title: t[Math.floor(R() * t.length)], ageH: Math.round(2 + R() * 60), status: STATUS[Math.floor(R() * STATUS.length)], sla: 'On track' });
    }
  });
  openList.sort(function (a, b) { return b.ageH - a.ageH; });
  openList[0].sla = 'Breached'; openList[1].sla = 'At risk'; openList[2].sla = 'At risk';

  /* ================= Sustainability ================= */
  var susC = {
    //                index energy water carbon recyc irrig renew reuse lighting
    'taj-sultan':     [89, 15.6, 19.4, 13.1, 45, 93, 7.9, 36, 29],
    'park-residence': [85, 13.9, 17.2, 11.6, 39, 90, 6.8, 33, 27],
    'shalya':         [88, 15.1, 19.0, 12.7, 44, 93, 8.6, 35, 28],
    'elect':          [90, 16.2, 20.1, 13.6, 47, 94, 9.4, 38, 30],
    'origami':        [83, 13.2, 16.8, 11.2, 36, 89, 7.2, 31, 26],
    'clubside':       [86, 14.4, 18.3, 12.0, 41, 92, 9.8, 37, 28]
  };
  var SUSK = ['index', 'energy', 'water', 'carbon', 'recycling', 'irrigation', 'renewable', 'reuse', 'lighting'];
  var susBy = {};
  ids.forEach(function (id) { var o = {}; SUSK.forEach(function (key, i) { o[key] = susC[id][i]; }); susBy[id] = o; });

  var SEASON = [0.78, 0.76, 0.82, 0.9, 1.02, 1.15, 1.24, 1.25, 1.12, 0.98, 0.85, 0.8];
  var WSEASON = [0.8, 0.8, 0.88, 0.98, 1.08, 1.18, 1.22, 1.22, 1.12, 1.0, 0.88, 0.84];
  var dayKwh = D.energyTodayKwh * 24 / (D.meta.snapshotMinutes / 60), dayM3 = D.communities.reduce(function (s, c) { return s + c.waterM3; }, 0) * 24 / (D.meta.snapshotMinutes / 60);
  var fs = function (arr, i) { return arr[months[i].m]; };
  var sc = CONFIG.sus.city;
  var eSave = meanFix(ramp(sc.energy, 1.8, 0.4), sc.energy), wSave = meanFix(ramp(sc.water, 2.2, 0.5), sc.water);
  var cRed = meanFix(ramp(sc.carbon, 1.6, 0.4), sc.carbon), recyc = meanFix(ramp(sc.recycling, 5, 1.2), sc.recycling);
  var renew = meanFix(ramp(sc.renewable, 1.4, 0.3), sc.renewable), reuse = meanFix(ramp(sc.reuse, 4, 1), sc.reuse);
  var irrig = meanFix(ramp(sc.irrigation, 2.5, 0.6), sc.irrigation), light = meanFix(ramp(sc.lighting, 2.5, 0.5), sc.lighting);
  var energyAct = months.map(function (_, i) { return Math.round(dayKwh * 30.4 * fs(SEASON, i) / 1000); });          // MWh
  var energyBase = energyAct.map(function (v, i) { return Math.round(v / (1 - eSave[i] / 100)); });
  var waterAct = months.map(function (_, i) { return Math.round(dayM3 * 30.4 * fs(WSEASON, i)); });                   // m³
  var waterBase = waterAct.map(function (v, i) { return Math.round(v / (1 - wSave[i] / 100)); });
  // carbon footprint: electricity + diesel/fleet + waste to landfill (t CO2e)
  var carbonAct = energyAct.map(function (v, i) { return Math.round(v * CONFIG.sus.gridFactor * (1 - renew[i] / 100) / 0.68); });
  var carbonBase = carbonAct.map(function (v, i) { return Math.round(v / (1 - cRed[i] / 100)); });
  var carbonSplit = { electricity: 0.68, fleet: 0.19, waste: 0.13 };
  var pvMwh = energyAct.map(function (v, i) { return r1(v * renew[i] / 100); });
  // waste (tonnes): ~1.1 kg / household / day
  var wasteT = months.map(function () { return Math.round(hhTotal * 1.1 * 30.4 / 1000 * (0.95 + R() * 0.1)); });
  var waste = wasteT.map(function (t, i) { var rec = recyc[i] / 100; return { recycled: Math.round(t * rec * 0.72), composted: Math.round(t * rec * 0.28), landfill: t - Math.round(t * rec * 0.72) - Math.round(t * rec * 0.28) }; });
  // street lighting
  var lightBaseMwh = Math.round(D.communities.reduce(function (s, c) { return s + c.lights; }, 0) * CONFIG.sus.luminaireKw * CONFIG.sus.lightingHours * 30.4 / 1000);
  var lightAct = light.map(function (p) { return Math.round(lightBaseMwh * (1 - p / 100)); });
  // financial savings over 12 months (EGP)
  var sumA = function (a) { return a.reduce(function (s, v) { return s + v; }, 0); };
  var savings = [
    { key: 'energy', name: 'Energy (buildings & public areas)', egp: Math.round((sumA(energyBase) - sumA(energyAct)) * 1000 * CONFIG.sus.tariffKwh) },
    { key: 'lighting', name: 'Street lighting (LED & dimming)', egp: Math.round((lightBaseMwh * 12 - sumA(lightAct)) * 1000 * CONFIG.sus.tariffKwh) },
    { key: 'water', name: 'Water & irrigation', egp: Math.round((sumA(waterBase) - sumA(waterAct)) * CONFIG.sus.tariffM3) },
    { key: 'pv', name: 'Solar self-generation', egp: Math.round(sumA(pvMwh) * 1000 * CONFIG.sus.tariffKwh) },
    { key: 'waste', name: 'Landfill fees avoided', egp: Math.round(sumA(waste.map(function (w) { return w.recycled + w.composted; })) * CONFIG.sus.landfillFeeT) }
  ];

  D.insights = {
    config: CONFIG, households: hh, householdsTotal: hhTotal, months: months.map(function (m) { return m.label; }),
    sat: { services: SERVICES, city: CONFIG.sat.city, targets: CONFIG.sat.targets, byCommunity: satBy, cityServices: cityServices,
      monthly: monthly, categories: CAT, catByCommunity: catByC, catResolution: catRes, catResponse: catResp, open: openList },
    sus: { keys: SUSK, city: CONFIG.sus.city, targets: CONFIG.sus.targets, byCommunity: susBy,
      monthly: { energySave: eSave, waterSave: wSave, carbonRed: cRed, recycling: recyc, renewable: renew, reuse: reuse, irrigation: irrig, lighting: light,
        energyAct: energyAct, energyBase: energyBase, waterAct: waterAct, waterBase: waterBase, carbonAct: carbonAct, carbonBase: carbonBase, pvMwh: pvMwh,
        waste: waste, lightAct: lightAct, lightBase: lightBaseMwh },
      carbonSplit: carbonSplit, savings: savings }
  };
})();
