import test from 'node:test';
import assert from 'node:assert/strict';
import {parseRadius, distanceKm, distanceLabel, onward} from '../web/near.mjs';

test('radius requires a single known area, valid latitude/longitude and a supported distance',()=>{
  const parse=hash=>parseRadius(new URLSearchParams(hash),['bc','ns']);
  assert.equal(parse('q=JAGOL&group=bc'),null);
  assert.deepEqual(parse('group=bc&near=49.168833,-122.573067&km=10'),
    {point:[49.168833,-122.573067],km:10,group:'bc'});
  for (const query of ['near=49,-122','near=,-122&km=10','near=-122,49&km=10','near=49,-122&km=100',
    'near=49,-122&km=10&group=ns','near=49,-122&near=50,-123&km=1','near=49,-122&km=5&km=10']) {
    assert.throws(()=>parse('group=bc&'+query));
  }
  assert.throws(()=>parse('group=XX&near=49,-122&km=10'));
});
test('distance uses latitude then longitude and accounts for latitude',()=>{
  assert.equal(distanceKm([49,-122],[49,-122]),0);
  assert.ok(Math.abs(distanceKm([60,-123],[60,-122])-55.6)<0.1);
  assert.ok(Math.abs(distanceKm([49.168833,-122.573067],[49.166389,-122.584444])-0.87)<0.02);
  assert.equal(distanceLabel(0.01),'Under 100 m');
});
test('only selected, mappable records contribute a point and BC links stay in BC',()=>{
  const row=(point,group)=>[null,null,null,null,null,null,point,null,group];
  assert.deepEqual(onward(row(null,'bc')),[]);
  assert.deepEqual(onward(row([-122,49],'bc')),[]);
  assert.equal(onward(row([44.6,-63.5],'ns')).length,1);
  assert.deepEqual(onward(row([49.166389,-122.584444],'bc')).map(([,href])=>href),
    ['/forgottenplaces/?nearLat=49.166389&nearLon=-122.584444&nearKm=25#nearby',
     '/bcplacenames/#near=49.166389,-122.584444&km=10']);
});
