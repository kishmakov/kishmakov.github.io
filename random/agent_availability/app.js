// Country-level exclusions as of 2026-12-28. See Data sources for scope.
const agents = [
  { name: 'Codex', vendor: 'OpenAI', icon: 'openai',
    excluded: ['BLR', 'CHN', 'CUB', 'IRN', 'PRK', 'RUS', 'SYR', 'VEN', 'XKX'] },
  { name: 'Claude Code', vendor: 'Anthropic', icon: 'claude-color',
    excluded: ['AFG', 'BLR', 'CHN', 'CUB', 'IRN', 'MMR', 'PRK', 'RUS', 'SYR', 'VEN', 'XKX', 'YEM'] },
  { name: 'Gemini CLI & Antigravity', vendor: 'Google', icon: 'gemini-color',
    excluded: ['AFG', 'AND', 'BLR', 'CHN', 'CUB', 'IRN', 'MCO', 'MDA', 'MMR', 'PRK', 'RUS', 'SMR', 'SYR', 'VAT'] },
  { name: 'Grok', vendor: 'SpaceX', icon: 'grok',
    excluded: ['CUB', 'IRN', 'PRK', 'SYR'] },
  { name: 'Cursor', vendor: 'Anysphere', icon: 'cursor',
    excluded: ['CUB', 'IRN', 'PRK', 'SYR'] },
  { name: 'Mistral Code', vendor: 'Mistral AI', icon: 'mistral-color',
    excluded: ['CUB', 'IRN', 'PRK', 'SYR'] },
];

const $ = id => document.getElementById(id);
const countries = Object.keys(gdp).filter(id => id !== 'WLD')
  .sort((a, b) => gdp[a][0].localeCompare(gdp[b][0], 'en'));
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });
const money = (value, metric) => value == null ? '—' : (metric === 1 ? '$' : 'Int$') + compact.format(value);

for (const agent of agents) {
  const label = document.createElement('label');
  label.innerHTML = `<img alt="" src="icons/${agent.icon}.svg">
    <span>${agent.name}<small>${agent.vendor}</small></span>
    <input type="checkbox" autocomplete="off">`;
  agent.input = label.querySelector('input');
  $('agents').append(label);
}
$('of').textContent = 'of ' + countries.length;
$('agents').addEventListener('change', update);
$('toggle').onclick = () => {
  const check = !agents.every(agent => agent.input.checked);
  agents.forEach(agent => agent.input.checked = check);
  update();
};
$('sources').onclick = () => document.querySelector('dialog').showModal();

let map;
let selected = [];
let restrictions = new Map();
function status(id) {
  const count = restrictions.get(id)?.length;
  return !count ? '' : count === selected.length ? 'full' : 'partial';
}

function update() {
  selected = agents.filter(agent => agent.input.checked);
  restrictions = new Map();
  for (const agent of selected) {
    for (const id of agent.excluded) {
      if (!restrictions.has(id)) restrictions.set(id, []);
      restrictions.get(id).push(agent.name);
    }
  }
  $('toggle').textContent = selected.length === agents.length ? 'Clear all' : 'Select all';
  const affected = [...restrictions.keys()];
  const full = affected.filter(id => status(id) === 'full').length;
  $('count').textContent = affected.length;
  $('distribution').textContent = `${affected.length - full} partially · ${full} fully restricted`;
  for (const [metric, key] of [[1, 'nominal'], [2, 'ppp']]) {
    const values = affected.map(id => gdp[id][metric]).filter(value => value != null);
    const total = values.reduce((sum, value) => sum + value, 0);
    const noData = affected.length && !values.length;
    $(key).textContent = noData ? '—' : money(total, metric);
    $(key + '-share').textContent = noData ? '—' : (total / gdp.WLD[metric] * 100).toFixed(2) + '%';
  }
  map?.refresh();
  if (!$('list-panel').hidden) renderList();
}

function renderList() {
  const query = $('search').value.trim().toLowerCase();
  const matches = countries.filter(id => gdp[id][0].toLowerCase().includes(query) || id.toLowerCase() === query);
  // Preserve alphabetical order within each group.
  matches.sort((a, b) => (restrictions.get(b)?.length || 0) - (restrictions.get(a)?.length || 0));
  $('results').textContent = matches.length + (matches.length === 1 ? ' country' : ' countries');
  document.querySelector('tbody').innerHTML = matches.map(id => {
    const [name, nominal, ppp] = gdp[id];
    return `<tr><td><i class="${status(id)}"></i>${name}</td>
      <td>${restrictions.get(id)?.join(', ') || '—'}</td>
      <td>${money(nominal, 1)}</td><td>${money(ppp, 2)}</td></tr>`;
  }).join('');
  document.querySelector('.scroll').scrollTop = 0;
}
$('search').oninput = renderList;
function switchView(list) {
  $('map-view').setAttribute('aria-pressed', !list);
  $('list-view').setAttribute('aria-pressed', list);
  $('map-panel').hidden = list;
  $('list-panel').hidden = !list;
  map?.hideTooltip();
  if (list) renderList();
}
$('map-view').onclick = () => switchView(false);
$('list-view').onclick = () => switchView(true);

// Load the map independently so the list and totals work without the CDN.
update();
const cdn = 'https://cdn.jsdelivr.net/npm/';
function loadScript(file, integrity) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = cdn + file;
    script.crossOrigin = 'anonymous';
    script.integrity = integrity;
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
}

async function loadMap() {
  const [world] = await Promise.all([
    fetch(cdn + 'world-atlas@2.0.2/countries-50m.json', {
      integrity: 'sha384-Aw4s9pX1PTPntIYkZ/qV9IYiF5Gv8eTl6Dd/TT56zfO1Wwd+owFwYUuuXNUMrWkc',
    }).then(response => {
      if (!response.ok) throw new Error('Map data unavailable');
      return response.json();
    }),
    loadScript('d3@7.9.2/dist/d3.min.js',
      'sha384-LxfWGZyh6PaLjBRPf7NWiEYs9Mn0UQ6ZmqbLLZhxlOBBNWF2a2K0Pfc5efkrNnhQ'),
    loadScript('topojson-client@3.1.0/dist/topojson-client.min.js',
      'sha384-Ukv1p/xTma6P4/2bY5KzWBw+ydSpXmhCMtyciIQVDJ1RmOxtCYNMF1uXT9T63H67'),
  ]);
  map = createMap(countryFeatures(world));
  map.refresh();
  $('map-status').hidden = true;
  document.querySelector('.zoom').hidden = false;
}

loadMap().catch(() => {
  $('map-status').textContent = 'Map unavailable. Use List to compare countries or reload to retry.';
  if (!$('map-panel').hidden) switchView(true);
});

function countryFeatures(world) {
  // world-atlas uses ISO numeric codes. GDP and agent coverage use alpha-3 codes.
  const iso = {
    '004': 'AFG', '008': 'ALB', '012': 'DZA', '020': 'AND', '024': 'AGO', '028': 'ATG', '031': 'AZE',
    '032': 'ARG', '036': 'AUS', '040': 'AUT', '044': 'BHS', '048': 'BHR', '050': 'BGD', '051': 'ARM',
    '052': 'BRB', '056': 'BEL', '064': 'BTN', '068': 'BOL', '070': 'BIH', '072': 'BWA', '076': 'BRA',
    '084': 'BLZ', '090': 'SLB', '096': 'BRN', '100': 'BGR', '104': 'MMR', '108': 'BDI', '112': 'BLR',
    '116': 'KHM', '120': 'CMR', '124': 'CAN', '132': 'CPV', '140': 'CAF', '144': 'LKA', '148': 'TCD',
    '152': 'CHL', '156': 'CHN', '158': 'TWN', '170': 'COL', '174': 'COM', '178': 'COG', '180': 'COD',
    '188': 'CRI', '191': 'HRV', '192': 'CUB', '196': 'CYP', '203': 'CZE', '204': 'BEN', '208': 'DNK',
    '212': 'DMA', '214': 'DOM', '218': 'ECU', '222': 'SLV', '226': 'GNQ', '231': 'ETH', '232': 'ERI',
    '233': 'EST', '242': 'FJI', '246': 'FIN', '250': 'FRA', '262': 'DJI', '266': 'GAB', '268': 'GEO',
    '270': 'GMB', '275': 'PSE', '276': 'DEU', '288': 'GHA', '296': 'KIR', '300': 'GRC', '308': 'GRD',
    '320': 'GTM', '324': 'GIN', '328': 'GUY', '332': 'HTI', '336': 'VAT', '340': 'HND', '348': 'HUN',
    '352': 'ISL', '356': 'IND', '360': 'IDN', '364': 'IRN', '368': 'IRQ', '372': 'IRL', '376': 'ISR',
    '380': 'ITA', '384': 'CIV', '388': 'JAM', '392': 'JPN', '398': 'KAZ', '400': 'JOR', '404': 'KEN',
    '408': 'PRK', '410': 'KOR', '414': 'KWT', '417': 'KGZ', '418': 'LAO', '422': 'LBN', '426': 'LSO',
    '428': 'LVA', '430': 'LBR', '434': 'LBY', '438': 'LIE', '440': 'LTU', '442': 'LUX', '450': 'MDG',
    '454': 'MWI', '458': 'MYS', '462': 'MDV', '466': 'MLI', '470': 'MLT', '478': 'MRT', '480': 'MUS',
    '484': 'MEX', '492': 'MCO', '496': 'MNG', '498': 'MDA', '499': 'MNE', '504': 'MAR', '508': 'MOZ',
    '512': 'OMN', '516': 'NAM', '520': 'NRU', '524': 'NPL', '528': 'NLD', '548': 'VUT', '554': 'NZL',
    '558': 'NIC', '562': 'NER', '566': 'NGA', '578': 'NOR', '583': 'FSM', '584': 'MHL', '585': 'PLW',
    '586': 'PAK', '591': 'PAN', '598': 'PNG', '600': 'PRY', '604': 'PER', '608': 'PHL', '616': 'POL',
    '620': 'PRT', '624': 'GNB', '626': 'TLS', '634': 'QAT', '642': 'ROU', '643': 'RUS', '646': 'RWA',
    '659': 'KNA', '662': 'LCA', '670': 'VCT', '674': 'SMR', '678': 'STP', '682': 'SAU', '686': 'SEN',
    '688': 'SRB', '690': 'SYC', '694': 'SLE', '702': 'SGP', '703': 'SVK', '704': 'VNM', '705': 'SVN',
    '706': 'SOM', '710': 'ZAF', '716': 'ZWE', '724': 'ESP', '728': 'SSD', '729': 'SDN', '740': 'SUR',
    '748': 'SWZ', '752': 'SWE', '756': 'CHE', '760': 'SYR', '762': 'TJK', '764': 'THA', '768': 'TGO',
    '776': 'TON', '780': 'TTO', '784': 'ARE', '788': 'TUN', '792': 'TUR', '795': 'TKM', '798': 'TUV',
    '800': 'UGA', '804': 'UKR', '807': 'MKD', '818': 'EGY', '826': 'GBR', '834': 'TZA', '840': 'USA',
    '854': 'BFA', '858': 'URY', '860': 'UZB', '862': 'VEN', '882': 'WSM', '887': 'YEM', '894': 'ZMB',
  };
  const regions = { Kosovo: 'XKX', Somaliland: 'SOM', 'N. Cyprus': 'CYP' };
  const collection = topojson.feature(world, world.objects.countries);
  collection.features = collection.features.filter(d => d.id !== '010'); // Antarctica
  for (const d of collection.features) {
    d.id = iso[d.id] || regions[d.properties.name];
  }
  // Tuvalu is absent at 1:50m. Mark the capital, Funafuti.
  collection.features.push({
    type: 'Feature', id: 'TUV', geometry: { type: 'Point', coordinates: [179.19, -8.52] },
  });
  return collection;
}

function createMap(features) {
  const projection = d3.geoNaturalEarth1().fitExtent([[16, 15], [984, 450]], features);
  const path = d3.geoPath(projection).pointRadius(1);
  const svg = d3.select('#atlas');
  const layer = svg.append('g');
  layer.append('path').attr('class', 'grid').attr('d', path(d3.geoGraticule().step([30, 20])()));
  const land = layer.selectAll('.land').data(features.features).join('path')
    .attr('d', path).attr('data-code', d => d.id);
  const oceans = layer.append('g').attr('class', 'ocean');
  for (const [name, lon, lat] of [
    ['Pacific Ocean', -141, -10], ['Atlantic Ocean', -42, 27], ['Indian Ocean', 79, -17],
  ]) {
    const [x, y] = projection([lon, lat]);
    oceans.append('text').attr('x', x).attr('y', y).text(name);
  }

  const markers = layer.append('g');
  // Keep restricted microstates visible even at world scale.
  function updateMarkers() {
    const scale = d3.zoomTransform(svg.node()).k;
    const tiny = features.features.filter(d => restrictions.has(d.id) && path.area(d) * scale ** 2 < 12);
    const dots = markers.selectAll('circle').data(tiny, d => d.id).join('circle')
      .attr('class', d => 'marker ' + status(d.id))
      .attr('cx', d => path.centroid(d)[0]).attr('cy', d => path.centroid(d)[1])
      .attr('r', 3.4 / scale).attr('vector-effect', 'non-scaling-stroke');
    bindTooltip(dots);
  }

  function hideTooltip() {
    $('tooltip').hidden = true;
    land.classed('active', false);
  }
  function showTooltip(event, d) {
    if (!gdp[d.id]) return hideTooltip();
    const [name, nominal, ppp] = gdp[d.id];
    const missing = restrictions.get(d.id);
    const detail = missing ? 'Unavailable: ' + missing.join(', ') :
      selected.length ? 'No restriction shown' : 'No agents selected';
    const tip = $('tooltip');
    tip.innerHTML = `<strong>${name}</strong><p>${detail}</p>
      <p>Nominal: ${money(nominal, 1)} · PPP: ${money(ppp, 2)}</p>`;
    tip.hidden = false;
    land.classed('active', feature => feature.id === d.id);
    const panel = $('map-panel');
    const [x, y] = d3.pointer(event, panel);
    tip.style.left = Math.max(6, Math.min(x + 13, panel.clientWidth - tip.offsetWidth - 6)) + 'px';
    tip.style.top = (y + tip.offsetHeight + 16 < panel.clientHeight ? y + 12 : Math.max(6, y - tip.offsetHeight - 12)) + 'px';
  }
  function bindTooltip(selection) {
    selection.on('pointermove', (event, d) => {
      if (!event.buttons && event.pointerType !== 'touch') showTooltip(event, d);
    }).on('pointerleave', event => {
      if (event.pointerType !== 'touch') hideTooltip();
    }).on('click', showTooltip);
  }
  bindTooltip(land);
  svg.on('click', event => { if (!event.target.matches('.land, .marker')) hideTooltip(); });
  const zoom = d3.zoom().scaleExtent([1, 16]).translateExtent([[0, 0], [1000, 465]])
    .on('start', hideTooltip).on('zoom', event => {
      const { transform } = event;
      layer.attr('transform', transform);
      $('zoom-in').disabled = transform.k >= 16;
      $('zoom-out').disabled = transform.k <= 1;
      oceans.attr('opacity', Math.max(0, 2 - transform.k));
      updateMarkers();
    });
  svg.call(zoom);
  $('zoom-in').onclick = () => svg.call(zoom.scaleBy, 1.6);
  $('zoom-out').onclick = () => svg.call(zoom.scaleBy, 1 / 1.6);
  $('reset').onclick = () => svg.call(zoom.transform, d3.zoomIdentity);
  $('zoom-out').disabled = true;

  function refresh() {
    hideTooltip();
    land.attr('class', d => 'land ' + status(d.id));
    updateMarkers();
  }
  return { refresh, hideTooltip };
}
