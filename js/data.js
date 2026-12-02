/* Taj City Operations Dashboard — dataset.
 * No operational dataset was supplied, so this prototype is seeded from the
 * readings shown on the approved Overview and labelled "Simulated readings".
 * Every card, chart, filter and CSV export reads from this one object.
 * Times are Cairo local time (Africa/Cairo). Event times are minutes after
 * Cairo midnight on the snapshot day.
 */
(function () {
  'use strict';
  var TZ = 'Africa/Cairo';
  var SNAP_HOUR = 21; // snapshot 21:00 Cairo — the approved chart runs to ~9 PM

  function pad(n) { return String(n).padStart(2, '0'); }
  function cairoParts(d) {
    var f = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
    var p = {};
    f.formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
    return { y: +p.year, m: +p.month, d: +p.day, h: (+p.hour) % 24, min: +p.minute };
  }
  function addDays(iso, n) {
    var a = iso.split('-').map(Number);
    return new Date(Date.UTC(a[0], a[1] - 1, a[2] + n)).toISOString().slice(0, 10);
  }
  function offsetLabel(iso) {
    try {
      var a = iso.split('-').map(Number);
      var d = new Date(Date.UTC(a[0], a[1] - 1, a[2], 12));
      var s = new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'shortOffset' }).formatToParts(d)
        .filter(function (x) { return x.type === 'timeZoneName'; })[0].value;
      return s.replace('GMT', 'UTC');
    } catch (e) { return 'Cairo'; }
  }

  var now = cairoParts(new Date());
  var today = now.y + '-' + pad(now.m) + '-' + pad(now.d);
  var snapDate = now.h >= SNAP_HOUR ? today : addDays(today, -1);

  // deterministic RNG so the prototype is stable for a given snapshot day
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = hash(seed); return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var R = rng('taj-' + snapDate);
  function ri(a, b) { return a + Math.floor(R() * (b - a + 1)); }
  function pick(arr) { return arr[Math.floor(R() * arr.length)]; }

  /* Community figures sum exactly to the approved Overview readings:
   * 1,280 kW · 420 m³ · 18/20 zones · 6/6 gates · 1,248 events (8 denied) ·
   * 142/148 CCTV · 1,176/1,200 streetlights (98%) · 12/14 cycles. */
  var communities = [
    { id: 'taj-sultan',     code: 'TS', name: 'Taj Sultan',     img: 'assets/c-taj-sultan.png',     powerKw: 282, waterM3: 92, cams: 30, camsOff: [12],    lights: 240, lightsOff: 5, access: 268, denied: 2, cyclesPlanned: 3, cyclesDone: 3, zones: 4, zonesOff: [], area: [[362,330],[400,268],[480,240],[600,228],[700,238],[790,270],[870,325],[820,345],[720,385],[600,395],[470,390],[380,370]], lbl: [615,312] },
    { id: 'park-residence', code: 'PR', name: 'Park Residence', img: 'assets/c-park-residence.png', powerKw: 243, waterM3: 80, cams: 26, camsOff: [7, 15], lights: 210, lightsOff: 4, access: 231, denied: 1, cyclesPlanned: 3, cyclesDone: 2, zones: 4, zonesOff: [2], area: [[48,285],[395,228],[352,330],[372,395],[470,410],[560,440],[555,515],[300,505],[48,495]], lbl: [205,400] },
    { id: 'shalya',         code: 'SH', name: 'Shalya',         img: 'assets/c-shalya.png',         powerKw: 205, waterM3: 67, cams: 24, camsOff: [19],    lights: 190, lightsOff: 4, access: 198, denied: 2, cyclesPlanned: 2, cyclesDone: 2, zones: 3, zonesOff: [], area: [[880,335],[960,315],[1150,285],[1270,275],[1380,320],[1460,375],[1380,410],[1290,440],[1180,410],[1080,395],[960,370]], lbl: [1175,350] },
    { id: 'elect',          code: 'EL', name: 'Elect',          img: 'assets/c-elect.png',          powerKw: 192, waterM3: 63, cams: 23, camsOff: [],      lights: 190, lightsOff: 3, access: 189, denied: 1, cyclesPlanned: 2, cyclesDone: 2, zones: 3, zonesOff: [], area: [[720,575],[780,410],[900,425],[1080,450],[1240,490],[1300,520],[1330,560],[1380,645],[1180,655],[950,610]], lbl: [1035,545] },
    { id: 'origami',        code: 'OR', name: 'Origami',        img: 'assets/c-origami.png',        powerKw: 179, waterM3: 59, cams: 23, camsOff: [9],     lights: 185, lightsOff: 4, access: 182, denied: 1, cyclesPlanned: 2, cyclesDone: 1, zones: 3, zonesOff: [2], area: [[560,440],[620,400],[720,385],[820,345],[880,340],[960,370],[1080,395],[1180,410],[1290,440],[1300,480],[1240,490],[1080,450],[900,425],[780,410],[720,575],[610,555],[555,515]], lbl: [655,470] },
    { id: 'clubside',       code: 'CL', name: 'Clubside',       img: 'assets/c-clubside.png',       powerKw: 179, waterM3: 59, cams: 22, camsOff: [14],    lights: 185, lightsOff: 4, access: 180, denied: 1, cyclesPlanned: 2, cyclesDone: 2, zones: 3, zonesOff: [], area: [[1300,480],[1460,390],[1560,430],[1700,480],[1945,560],[1935,725],[1720,752],[1400,690],[1380,645],[1330,560]], lbl: [1650,595] }
  ];
  /* area / lbl: INDICATIVE community outlines on assets/masterplan.png (1953x805 px).
   * No official plot plan was supplied - replace with surveyed boundaries when available. */
  var totalKw = communities.reduce(function (s, c) { return s + c.powerKw; }, 0);
  var totalWater = communities.reduce(function (s, c) { return s + c.waterM3; }, 0);
  communities.forEach(function (c) { c.powerShare = c.powerKw / totalKw; c.waterShare = c.waterM3 / totalWater; });
  var byId = {}; communities.forEach(function (c) { byId[c.id] = c; });

  // Power demand today (kW, hourly 00:00 → 21:00), traced from the approved chart.
  var powerTrend = [620, 580, 545, 540, 510, 505, 530, 580, 650, 740, 830, 900, 990, 1090, 1190, 1300, 1360, 1350, 1290, 1270, 1260, 1280];

  // Water consumption today by hour (m³ in hour h → h+1), irrigation-heavy at dawn and dusk, sums to 420.
  var wWeights = [6, 5, 5, 6, 22, 30, 32, 24, 14, 12, 11, 11, 12, 12, 13, 14, 16, 22, 30, 34, 28];
  var wSum = wWeights.reduce(function (a, b) { return a + b; }, 0);
  var waterHourly = wWeights.map(function (w) { return Math.round(w / wSum * totalWater * 10) / 10; });
  var drift = Math.round((totalWater - waterHourly.reduce(function (a, b) { return a + b; }, 0)) * 10) / 10;
  waterHourly[19] = Math.round((waterHourly[19] + drift) * 10) / 10;

  // Irrigation zones and today's cycles
  var zones = [], cycles = [], zn = 1, cyn = 1;
  var areaNames = ['North green', 'Central boulevard', 'Park belt', 'South verge'];
  communities.forEach(function (c) {
    c.zoneIds = [];
    for (var i = 1; i <= c.zones; i++) {
      var id = 'IZ-' + pad(zn++);
      zones.push({ id: id, community: c.id, name: c.name + ' · ' + areaNames[i - 1], online: c.zonesOff.indexOf(i) === -1 });
      c.zoneIds.push(id);
    }
  });
  communities.forEach(function (c, ci) {
    var onlineZones = zones.filter(function (z) { return z.community === c.id && z.online; });
    for (var k = 0; k < c.cyclesPlanned; k++) {
      var z = onlineZones[k % onlineZones.length];
      var evening = k % 2 === 1;
      var start = (evening ? 18 * 60 : 4 * 60 + 30) + ci * 15 + (k > 1 ? 45 : 0);
      var status = 'Complete';
      if (k >= c.cyclesDone) {
        if (c.id === 'park-residence') { z = zones.filter(function (x) { return x.community === c.id && !x.online; })[0]; status = 'Skipped'; }
        else { start = 22 * 60 + 30; status = 'Scheduled'; }
      }
      cycles.push({ id: 'IC-' + pad(cyn++), community: c.id, zone: z.id, start: start, durationMin: 35 + ci * 5, status: status,
        note: status === 'Skipped' ? 'Controller offline' : status === 'Scheduled' ? 'Starts after snapshot' : '' });
    }
  });

  // Gates — one main gate per community (6/6 online)
  var barrier = ['Closed', 'Closed', 'Open', 'Closed', 'Closed', 'Open'];
  var gates = communities.map(function (c, i) {
    return { id: 'G' + (i + 1), name: 'Gate ' + (i + 1) + ' · ' + c.name, community: c.id, online: true, barrier: barrier[i], heartbeat: SNAP_HOUR * 60 - 1 };
  });

  // Access events — 1,248 today, 8 denied
  var hWeights = [4, 2, 1, 1, 2, 5, 14, 30, 34, 22, 15, 14, 15, 16, 17, 22, 28, 30, 25, 19, 14];
  var hSum = hWeights.reduce(function (a, b) { return a + b; }, 0);
  var events = [];
  var types = [['Resident card', 0.52], ['Vehicle plate', 0.28], ['Visitor QR', 0.13], ['Staff badge', 0.07]];
  var denyReasons = ['Expired visitor QR', 'Unregistered plate', 'Card not recognised', 'Outside permitted hours'];
  function pickType() { var r = R(), s = 0; for (var i = 0; i < types.length; i++) { s += types[i][1]; if (r < s) return types[i][0]; } return types[0][0]; }
  gates.forEach(function (g) {
    var c = byId[g.community];
    var mins = [];
    // allocate per-hour counts that sum exactly to c.access
    var alloc = hWeights.map(function (w) { return Math.floor(w / hSum * c.access); });
    var rem = c.access - alloc.reduce(function (a, b) { return a + b; }, 0);
    for (var r = 0; rem > 0; r++, rem--) alloc[[8, 17, 7, 16, 18, 9, 15, 19][r % 8]]++;
    alloc.forEach(function (n, h) { for (var i = 0; i < n; i++) mins.push(h * 60 + Math.floor(R() * 60)); });
    var deniedIdx = {};
    while (Object.keys(deniedIdx).length < c.denied) deniedIdx[Math.floor(R() * mins.length)] = true;
    mins.forEach(function (m, i) {
      var t = pickType();
      var den = !!deniedIdx[i];
      events.push({ t: m, gate: g.id, community: c.id, type: t, dir: R() < 0.5 ? 'In' : 'Out', result: den ? 'Denied' : 'Granted',
        credential: (t === 'Vehicle plate' ? 'Plate ••' : t === 'Visitor QR' ? 'QR ••' : 'Card ••') + String(ri(100, 999)),
        reason: den ? pick(denyReasons) : '' });
    });
  });
  events.sort(function (a, b) { return a.t - b.t; });
  events.forEach(function (e, i) { e.id = 'AE-' + String(i + 1).padStart(4, '0'); });

  // CCTV — 148 cameras, 6 offline
  var cameras = [];
  var camAreas = ['Gate', 'Gate', 'Gate', 'Gate', 'Perimeter', 'Street', 'Park', 'Street', 'Perimeter', 'Amenity'];
  communities.forEach(function (c, ci) {
    for (var i = 1; i <= c.cams; i++) {
      var off = c.camsOff.indexOf(i) !== -1;
      cameras.push({ id: 'CAM-' + c.code + '-' + pad(i), community: c.id, gate: i <= 4 ? gates[ci].id : null,
        area: camAreas[(i - 1) % camAreas.length], online: !off,
        lastSeen: off ? (SNAP_HOUR - 1 - (i % 5)) * 60 + ri(0, 59) : SNAP_HOUR * 60 - ri(0, 1) });
    }
  });

  // Water pumps and tanks — booster station, metered city-wide only
  var pumps = [
    { id: 'P-01', name: 'Booster pump 1', status: 'Running', online: true, flow: 0, kw: 37, hours: 18.6 },
    { id: 'P-02', name: 'Booster pump 2', status: 'Running', online: true, flow: 0, kw: 37, hours: 16.2 },
    { id: 'P-03', name: 'Booster pump 3', status: 'Standby', online: true, flow: 0, kw: 0, hours: 4.1 },
    { id: 'P-04', name: 'Booster pump 4', status: 'Tripped', online: false, flow: null, kw: null, hours: 11.0, since: 19 * 60 + 42 },
    { id: 'P-05', name: 'Irrigation pump', status: 'Running', online: true, flow: 0, kw: 22, hours: 7.5 }
  ];
  var flowNow = waterHourly[waterHourly.length - 1];
  pumps[0].flow = Math.round(flowNow * 0.4 * 10) / 10; pumps[1].flow = Math.round(flowNow * 0.35 * 10) / 10;
  pumps[4].flow = Math.round((flowNow - pumps[0].flow - pumps[1].flow) * 10) / 10;
  var tanks = [
    { id: 'T-01', name: 'Ground reservoir A', capacity: 2500, level: 78 },
    { id: 'T-02', name: 'Ground reservoir B', capacity: 2500, level: 71 },
    { id: 'T-03', name: 'Elevated tank',      capacity: 800,  level: 64 },
    { id: 'T-04', name: 'Irrigation tank',    capacity: 1200, level: null, note: 'Level sensor fault' }
  ];

  // Streetlight circuits (per community)
  var lightCircuits = [];
  communities.forEach(function (c) {
    var n = 4, per = Math.floor(c.lights / n), offLeft = c.lightsOff;
    for (var i = 1; i <= n; i++) {
      var total = i === n ? c.lights - per * (n - 1) : per;
      var off = i === 1 ? Math.min(offLeft, Math.ceil(c.lightsOff * 0.6)) : i === 2 ? offLeft : 0;
      offLeft -= off;
      lightCircuits.push({ id: 'SL-' + c.code + '-' + pad(i), community: c.id, total: total, off: off });
    }
  });

  // Work orders — 12 open
  function d(n) { return addDays(snapDate, -n); }
  var workOrders = [
    { id: 'WO-2611', title: 'Booster pump trip — motor overload',       asset: 'P-04',      community: null,             priority: 'Critical', team: 'Mechanical',        status: 'In progress', opened: [d(0), 19 * 60 + 48] },
    { id: 'WO-2610', title: 'Irrigation controller offline',            asset: 'IZ-06',     community: 'park-residence', priority: 'High',     team: 'Irrigation',        status: 'Assigned',    opened: [d(0), 3 * 60 + 55] },
    { id: 'WO-2604', title: 'Zone valve not responding',                asset: 'IZ-16',     community: 'origami',        priority: 'High',     team: 'Irrigation',        status: 'In progress', opened: [d(1), 6 * 60 + 12] },
    { id: 'WO-2608', title: 'Camera offline — no video',                asset: 'CAM-PR-07', community: 'park-residence', priority: 'Medium',   team: 'Security systems',  status: 'Open',        opened: [d(0), 11 * 60 + 20] },
    { id: 'WO-2609', title: 'Camera offline — network',                 asset: 'CAM-PR-15', community: 'park-residence', priority: 'Medium',   team: 'Security systems',  status: 'Open',        opened: [d(0), 14 * 60 + 5] },
    { id: 'WO-2605', title: 'Camera offline — PoE fault',               asset: 'CAM-OR-09', community: 'origami',        priority: 'Medium',   team: 'Security systems',  status: 'Assigned',    opened: [d(1), 17 * 60 + 31] },
    { id: 'WO-2599', title: 'Camera lens obstruction',                  asset: 'CAM-TS-12', community: 'taj-sultan',     priority: 'Low',      team: 'Security systems',  status: 'On hold',     opened: [d(3), 9 * 60 + 40] },
    { id: 'WO-2602', title: 'Streetlight circuit — luminaires out',     asset: 'SL-TS-01',  community: 'taj-sultan',     priority: 'Medium',   team: 'Electrical',        status: 'In progress', opened: [d(2), 19 * 60 + 2] },
    { id: 'WO-2606', title: 'Streetlight circuit — luminaires out',     asset: 'SL-SH-01',  community: 'shalya',         priority: 'Low',      team: 'Electrical',        status: 'Assigned',    opened: [d(1), 18 * 60 + 47] },
    { id: 'WO-2600', title: 'Tank level sensor fault — no reading',     asset: 'T-04',      community: null,             priority: 'Medium',   team: 'Instrumentation',   status: 'Assigned',    opened: [d(2), 8 * 60 + 15] },
    { id: 'WO-2597', title: 'Barrier arm recalibration',                asset: 'G3',        community: 'shalya',         priority: 'Low',      team: 'Security systems',  status: 'On hold',     opened: [d(4), 13 * 60 + 30] },
    { id: 'WO-2607', title: 'Streetlight circuit — luminaires out',     asset: 'SL-CL-01',  community: 'clubside',       priority: 'Low',      team: 'Electrical',        status: 'Open',        opened: [d(0), 18 * 60 + 25] }
  ];
  var closedToday = { 'taj-sultan': 1, 'park-residence': 0, 'shalya': 1, 'elect': 1, 'origami': 0, 'clubside': 0, _city: 1 };

  // Active alarms (2)
  var alarms = [
    { id: 'AL-0912', title: 'Booster pump P-04 tripped', detail: 'Motor overload · since 19:42', asset: 'P-04', community: null, severity: 'Critical', link: '#/utilities/pumps' },
    { id: 'AL-0908', title: 'Irrigation controller IZ-06 offline', detail: 'Park Residence · since 03:51', asset: 'IZ-06', community: 'park-residence', severity: 'High', link: '#/utilities/irrigation' }
  ];

  // Daily history (30 Cairo days ending on the snapshot day) for Reports.
  function trapz(vals) { var s = 0; for (var i = 1; i < vals.length; i++) s += (vals[i - 1] + vals[i]) / 2; return s; }
  var energyTodayKwh = Math.round(trapz(powerTrend));
  var daily = [];
  for (var back = 29; back >= 0; back--) {
    var date = addDays(snapDate, -back);
    communities.forEach(function (c) {
      var row;
      if (back === 0) {
        var cams = cameras.filter(function (x) { return x.community === c.id; });
        row = {
          date: date, community: c.id, partial: true,
          energyKwh: energyTodayKwh * c.powerShare,
          peakKw: Math.max.apply(null, powerTrend) * c.powerShare,
          waterM3: c.waterM3,
          cyclesPlanned: c.cyclesPlanned, cyclesDone: c.cyclesDone,
          accessGranted: c.access - c.denied, accessDenied: c.denied,
          woOpened: workOrders.filter(function (w) { return w.community === c.id && w.opened[0] === date; }).length,
          woClosed: closedToday[c.id],
          lightsPct: (c.lights - c.lightsOff) / c.lights * 100,
          cctvPct: cams.filter(function (x) { return x.online; }).length / cams.length * 100
        };
      } else {
        var dow = new Date(date + 'T12:00:00Z').getUTCDay();
        var wkd = (dow === 5 || dow === 6) ? 0.93 : 1;
        var e = Math.round(energyTodayKwh * 24 / 21 * c.powerShare * wkd * (0.9 + R() * 0.18));
        var planned = c.cyclesPlanned;
        row = {
          date: date, community: c.id, partial: false,
          energyKwh: e,
          peakKw: Math.round(1360 * c.powerShare * (0.92 + R() * 0.14)),
          waterM3: Math.round(c.waterM3 * 24 / 21 * (0.88 + R() * 0.22)),
          cyclesPlanned: planned, cyclesDone: R() < 0.82 ? planned : planned - 1,
          accessGranted: Math.round((c.access - c.denied) * 24 / 21 * wkd * (0.9 + R() * 0.2)),
          accessDenied: ri(0, 3),
          woOpened: R() < 0.35 ? ri(1, 2) : 0, woClosed: R() < 0.4 ? ri(1, 2) : 0,
          lightsPct: Math.round((97.2 + R() * 2.4) * 10) / 10,
          cctvPct: Math.round((95.5 + R() * 4) * 10) / 10
        };
      }
      daily.push(row);
    });
  }

  window.TAJ_DATA = {
    meta: {
      source: 'Simulated readings',
      seededFrom: 'approved Overview layout',
      timezone: TZ, offset: offsetLabel(snapDate),
      snapshotDate: snapDate, snapshotMinutes: SNAP_HOUR * 60, generatedCairo: now
    },
    communities: communities, communityById: byId,
    powerTrend: powerTrend, waterHourly: waterHourly, energyTodayKwh: energyTodayKwh,
    zones: zones, cycles: cycles, gates: gates, events: events, cameras: cameras,
    pumps: pumps, tanks: tanks, lightCircuits: lightCircuits,
    workOrders: workOrders, closedToday: closedToday, alarms: alarms, daily: daily,
    facts: [
      { label: 'Developer', value: 'Madinet Masr' },
      { label: 'Location', value: 'New Cairo, near the Ring Road and Cairo–Suez Road' },
      { label: 'Communities featured in the overview', value: 'Taj Sultan, Park Residence, Shalya, Elect, Origami, Clubside' },
      { label: 'Tajed commercial district', value: 'Over 39,000 m² across nine zones', source: 'Developer announcement, May 2024' },
      { label: 'Unit handovers', value: '1,704 Taj City units handed over in FY 2025', source: 'Reported by Madinet Masr' }
    ],
    util: { addDays: addDays, pad: pad }
  };
})();
