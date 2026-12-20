const svgNamespace = "http://www.w3.org/2000/svg";
const create = name => document.createElementNS(svgNamespace, name);
const outline = await fetch(new URL("./map-outline.json", import.meta.url)).then(response => {
  if (!response.ok) throw new Error("No map outline");
  return response.json();
});

const width = 350;
const height = 190;
// Equal display scale around the atlas centre. A reference dot is not a surveyed boundary.
const place = (lon, lat) => [12 + (lon + 150) * 3.06, 8 + (85 - lat) * 3.65];

function pathFor(polygon) {
  return polygon.map(ring => ring.map(([lon, lat], index) => {
    const [x, y] = place(lon, lat);
    return `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join("") + "Z").join("");
}

const countries = outline.features.flatMap(({ geometry }) => {
  const polygons = geometry.type === "MultiPolygon" ? geometry.coordinates : [geometry.coordinates];
  return polygons.map(pathFor);
});

const radius = 81;
function radiusChart(target, km) {
  const rings = create("g");
  rings.setAttribute("aria-hidden","true");
  for (const r of [radius, radius / 2]) {
    const circle = create("circle");
    circle.setAttribute("cx", width / 2);
    circle.setAttribute("cy", height / 2);
    circle.setAttribute("r", r);
    circle.setAttribute("stroke","#42706c");
    circle.setAttribute("fill", r === radius ? "#fdf6e6" : "#f5e7cd");
    rings.append(circle);
  }
  for (const [x, y, dx, dy] of [[width/2-radius, height/2, 2*radius, 0],
      [width/2, height/2-radius, 0, 2*radius], [width/2-10, height/2, 20, 0],
      [width/2, height/2-10, 0, 20], [width/2+radius/2, height/2, 55, 0],
      [width/2+radius*0.8, height/2-radius*0.6, radius*0.7, 0]]) {
    const line = create("line");
    line.setAttribute("x1", x);
    line.setAttribute("x2", x+dx);
    line.setAttribute("y1", y);
    line.setAttribute("y2", y+dy);
    line.setAttribute("stroke", Math.max(dx,dy) === 20 ? "#143c3d" : "#537665");
    line.setAttribute("stroke-width", Math.max(dx,dy) === 20 ? 2 : .7);
    rings.append(line);
  }
  for (const [x,y,value] of [[301,51,km + " km"], [276,99,(km/2) + " km"], [18,32,"↑ N"]]) {
    const text = create("text");
    text.setAttribute("x",x);
    text.setAttribute("y",y);
    text.setAttribute("fill","#143c3d");
    text.setAttribute("font-size",12);
    text.textContent = value;
    rings.append(text);
  }
  target.append(rings);
}

// Distance comes from the worker. Bearing and distance from the same origin
// place nearby points on a north-up azimuthal equidistant plot.
function localPoint(row, near) {
  const rad = Math.PI / 180;
  const lat = row[6][0] * rad;
  const start = near.point[0] * rad;
  const delta = (row[6][1] - near.point[1]) * rad;
  const east = Math.sin(delta) * Math.cos(lat);
  const north = Math.cos(start) * Math.sin(lat) - Math.sin(start) * Math.cos(lat) * Math.cos(delta);
  const bearing = Math.atan2(east, north);
  const length = radius * row[9] / near.km;
  return [width / 2 + length * Math.sin(bearing), height / 2 - length * Math.cos(bearing)];
}

export function draw(target, rows, select, near) {
  target.replaceChildren();
  target.setAttribute("viewBox", `0 0 ${width} ${height}`);
  target.setAttribute("aria-label", near ? "Names within " + near.km + " km, north up" : "Canadian map markers");
  if (near) radiusChart(target, near.km);
  else for (const data of countries) {
    const path = create("path");
    path.setAttribute("d", data);
    path.setAttribute("fill", "#c0d2ac");
    path.setAttribute("fill-rule", "evenodd");
    path.setAttribute("stroke", "#758b71");
    path.setAttribute("stroke-width", ".55");
    target.append(path);
  }
  let plotted = 0;
  for (const [index, row] of rows.entries()) {
    if (!row[6]) continue;
    const [lat, lon] = row[6];
    const [x, y] = near ? localPoint(row, near) : place(lon, lat);
    if (x < 0 || x > width || y < 0 || y > height) continue;
    const dot = create("circle");
    dot.setAttribute("cx", x);
    dot.setAttribute("cy", y);
    dot.setAttribute("r", 4.5);
    dot.setAttribute("class", "place-dot");
    dot.dataset.result = String(index);
    dot.setAttribute("tabindex", "0");
    dot.setAttribute("role", "button");
    dot.setAttribute("aria-label", row[0]);
    const tooltip = create("title");
    tooltip.textContent = row[0];
    dot.append(tooltip);
    dot.addEventListener("click", () => select(row));
    dot.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        select(row);
      }
    });
    target.append(dot);
    plotted++;
  }
  return plotted;
}
