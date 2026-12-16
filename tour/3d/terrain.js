/* 028 — 고정밀 3D(공공 공간정보 WebGL 3D 지도 3.0). 부모(/tour/)와 postMessage 로만 이야기한다. */
(function () {
  'use strict';
  var Q = new URLSearchParams(location.search), lat = +Q.get('lat'), lon = +Q.get('lon'), d = +Q.get('d') || 100, map = null, shown = true, rings = [], up = false;
  function post(m) { if (parent !== window) parent.postMessage(m, location.origin); }
  function fail(m) { post({ kts3d: 'error', msg: m }); }
  /* 좌표는 '보는 지점'. 공공 공간정보가 스스로 남쪽으로 물러서고 높이는 약 1.9배가 된다(실측) */
  function cam(la, lo, z) { return new vw.CameraPosition(new vw.CoordZ(lo, la, z), new vw.Direction(0, -55, 0)); }
  function draw() {
    if (!up) return;
    rings.forEach(function (r, i) {
      var id = 'kts-parcel' + i;
      try { if (map.getObjectById(id)) map.removeObjectById(id); } catch (e) { }
      if (!shown) return;
      try {
        var p = new vw.geom.Polygon(new vw.Collection(r.map(function (v) { return new vw.Coord(v[0], v[1]); })));
        p.setId(id); p.setFillColor(new vw.Color(255, 163, 71, 70)); p.setOutLineColor(new vw.Color(255, 163, 71, 255)); p.setOutLineWidth(3); p.setDistanceFromTerrain(2); p.create();
      } catch (e) { }
    });
  }
  function loop(v) { try { if ('useDefaultRenderLoop' in ws3d.viewer) ws3d.viewer.useDefaultRenderLoop = v; } catch (e) { } }
  addEventListener('message', function (e) {
    var m = e.data; if (e.origin !== location.origin || !m) return;
    if (m.kts3d === 'ring') { rings = (m.rings || []).map(function (q) { return q[0]; }); draw(); }
    if (m.kts3d === 'parcel') { shown = !!m.show; draw(); }
    if (m.kts3d === 'bld') { try { var l = map.getLayerElement('facility_build'); if (l) { if (m.show) l.show(); else l.hide(); } } catch (x) { } }
    if (m.kts3d === 'move' && up) map.moveTo(cam(+m.lat, +m.lon, +m.z || 800));
    if (m.kts3d === 'pause') loop(false);
    if (m.kts3d === 'resume') loop(true);
  });
  if (!window.vw || !vw.Map || !window.vworldIsValid) { fail('net'); return; }
  if (vworldIsValid !== 'true' || vworldErrMsg) { fail('key'); return; }
  var c = document.createElement('canvas'); if (!(c.getContext('webgl2') || c.getContext('webgl'))) { fail('webgl'); return; }
  try {
    vw.ws3dInitCallBack = function () { up = true; post({ kts3d: 'ready' }); };
    map = new vw.Map();
    map.setOption({ mapId: 'vmap', initPosition: cam(lat, lon, Math.max(160, Math.min(2100, d * 2.2))), logo: true, navigation: innerWidth >= 600 });
    map.start();
  } catch (e) { fail('start'); }
})();
