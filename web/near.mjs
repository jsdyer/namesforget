// Coordinates are decimal latitude then longitude, as in the CGNDB export.
// The group is required so the browser reads only the requested area shards.
export function pointOK(point) {
  return Array.isArray(point) && point.length===2 && point.every(Number.isFinite) &&
    Math.abs(point[0])<=90 && Math.abs(point[1])<=180;
}
export function parseRadius(params, groups) {
  if (!params.has('near') && !params.has('km')) return null;
  const group=params.get('group');
  const coords=(params.get('near')||'').split(',');
  const point=coords.map(Number);
  if (['near','km','group'].some(key=>params.getAll(key).length!==1) ||
      !groups.includes(group) || !['1','5','10','25'].includes(params.get('km')) ||
      !coords.every(v=>/^-?\d{1,3}(?:\.\d{1,8})?$/.test(v)) || !pointOK(point)) {
    throw new Error('That nearby search is incomplete or outside the available areas. Select a name to start again.');
  }
  return {point,km:Number(params.get('km')),group};
}
export function distanceKm([lat,lon],[y,x]) {
  const rad=Math.PI/180;
  const a=Math.sin((y-lat)*rad/2)**2+Math.cos(y*rad)*Math.cos(lat*rad)*Math.sin((x-lon)*rad/2)**2;
  return 12742.0176*Math.asin(Math.min(1,Math.sqrt(a)));
}
export function distanceLabel(km) {
  if (km===0) return 'At the reference point';
  if (km<0.1) return 'Under 100 m';
  return km.toFixed(1)+' km';
}
export function onward(row) {
  const point=row[6], group=row[8];
  if (!pointOK(point)) return [];
  const [lat,lon]=point.map(v=>v.toFixed(6));
  const links=[['Historic places and shipwrecks within 25 km','/forgottenplaces/?'+new URLSearchParams({nearLat:lat,nearLon:lon,nearKm:25})+'#nearby']];
  if (group==='bc' && lat>=48 && lat<=61 && lon>=-140 && lon<=-113) {
    links.push(['Look up nearby BC naming decisions','/bcplacenames/#near='+lat+','+lon+'&km=10']);
  }
  return links;
}
