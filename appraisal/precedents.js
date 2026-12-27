/* 559 — 법원 경매 감정 선례 DB. 실제로 확보한 건만 넣는다(이름·전화 등 개인정보와 감정평가서 원문은 넣지 않는다).
   한 건: { court, caseNo, itemNo, type, addr, jibok, zone, road('있음'|'맹지'), slopeDeg, areaPublic, areaActual, jigaPerM2, jigaYear,
           appraisedTotal, appraisedLand, appraisedBuilding, priceDate('YYYY-MM-DD'), method, ratio(토지 감정가÷공시지가 총액), bidRate,
           srcUrl, collectedAt, excluded, excludeWhy }  — meta.count 는 rows.length 와 같아야 한다 */
window.KTS_APR_PRECEDENTS = {
  meta: { version: '2026-12-27', count: 0, collectedAt: '', sources: [], verified: false, status: '미확보' },
  rows: []
};
