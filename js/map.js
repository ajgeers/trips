import { MAP_CONFIG, TILE_LAYER_CONFIG, POLYLINE_OPTIONS, ARROW_CONFIG, MARKER_RADIUS } from './config.js';
import { filterCSV, getRouteLegs, processDataToGeoJSON, splitFeaturesByAccommodation } from './data-utils.js';
import { createPopupContent, createMarker } from './markers.js';

let map = L.map('map', MAP_CONFIG);

L.tileLayer(TILE_LAYER_CONFIG.url, TILE_LAYER_CONFIG.options).addTo(map);

const tripSelector = document.getElementById('trip-selector');
const showSightsCheckbox = document.getElementById('show-sights');
let currentData = [];
let polylineLayer;
let decoratorLayer;
let nonAccommodationLayer;
let accommodationLayer;
let labelLayer;
let labelElements = [];
let routeLegs = [];
let arrows = [];

tripSelector.addEventListener('change', function() {
    const selectedTrip = tripSelector.value;
    loadTripData(`./data/${selectedTrip}`);
});

showSightsCheckbox.addEventListener('change', function() {
    renderMap();
});

map.on('zoomend', updateArrowVisibility);
// moveend fires after both panning and zooming. Labels off-screen are hidden, so placement
// has to rerun when panning reveals them.
map.on('moveend', resolveLabelCollisions);
window.addEventListener('resize', resolveLabelCollisions);
if (document.fonts) document.fonts.ready.then(resolveLabelCollisions);

function clearMapLayers() {
    if (polylineLayer) map.removeLayer(polylineLayer);
    if (decoratorLayer) map.removeLayer(decoratorLayer);
    if (nonAccommodationLayer) map.removeLayer(nonAccommodationLayer);
    if (accommodationLayer) map.removeLayer(accommodationLayer);
    if (labelLayer) map.removeLayer(labelLayer);
    labelElements = [];
    routeLegs = [];
    arrows = [];
}

// A small triangle at the midpoint of a leg, rotated to the direction of travel there.
// Mercator angles don't change with zoom, so the rotation is computed once.
function createMidpointArrow(leg) {
    const proj = L.Projection.SphericalMercator;
    const mid = Math.floor(leg.length / 2);
    const before = proj.project(L.latLng(leg[mid - 1]));
    const after = proj.project(L.latLng(leg[mid + 1]));
    // Screen y points down, projected y points up
    const angle = Math.atan2(-(after.y - before.y), after.x - before.x) * 180 / Math.PI;

    const { length, width, color } = ARROW_CONFIG;
    const svg = `<svg width="${length}" height="${width}" viewBox="0 0 ${length} ${width}"
        style="transform: rotate(${angle}deg); display: block;">
        <polygon points="0,0 ${length},${width / 2} 0,${width}" fill="${color}"/></svg>`;

    return L.marker(leg[mid], {
        icon: L.divIcon({
            className: 'route-arrow',
            html: svg,
            iconSize: [length, width],
            iconAnchor: [length / 2, width / 2]
        }),
        interactive: false,
        keyboard: false
    });
}

function legPixelLength(leg) {
    const a = map.latLngToLayerPoint(leg[0]);
    const b = map.latLngToLayerPoint(leg[leg.length - 1]);
    return a.distanceTo(b);
}

function updateArrowVisibility() {
    arrows.forEach(({ marker, leg }) => {
        const el = marker.getElement();
        if (el) el.style.visibility = legPixelLength(leg) >= ARROW_CONFIG.minLegLength ? '' : 'hidden';
    });
}

function drawPolyline(data) {
    routeLegs = getRouteLegs(data);
    polylineLayer = L.polyline(routeLegs, POLYLINE_OPTIONS).addTo(map);
    decoratorLayer = L.layerGroup().addTo(map);
    arrows = routeLegs.map(leg => {
        const marker = createMidpointArrow(leg);
        decoratorLayer.addLayer(marker);
        return { marker, leg };
    });
}

function drawMarkers(geojson) {
    const { accommodation, other } = splitFeaturesByAccommodation(geojson);

    if (other.length > 0) {
        nonAccommodationLayer = L.geoJSON({ type: 'FeatureCollection', features: other }, {
            onEachFeature: createPopupContent,
            pointToLayer: createMarker
        }).addTo(map);
    }

    // Draw accommodation markers last so they appear on top when overlapping with other markers
    accommodationLayer = L.geoJSON({ type: 'FeatureCollection', features: accommodation }, {
        onEachFeature: createPopupContent,
        pointToLayer: createMarker
    }).addTo(map);
}

// One placename label per overnight location (features are already grouped by coordinates)
function drawLabels(geojson) {
    const { accommodation } = splitFeaturesByAccommodation(geojson);
    labelLayer = L.layerGroup().addTo(map);

    accommodation.forEach(feature => {
        const [lng, lat] = feature.geometry.coordinates;
        const label = document.createElement('div');
        label.className = 'place-label';
        label.style.setProperty('--offset', `${MARKER_RADIUS + 5}px`);
        label.textContent = feature.properties.placename;

        const anchor = L.marker([lat, lng], {
            icon: L.divIcon({ className: 'place-label-anchor', iconSize: [0, 0], html: label }),
            interactive: false,
            keyboard: false
        });
        labelLayer.addLayer(anchor);
        labelElements.push({ anchor, latlng: L.latLng(lat, lng) });
    });

    resolveLabelCollisions();
}

const LABEL_POSITIONS = ['right', 'left', 'above', 'below'];

function rectsOverlap(a, b, pad = 1) {
    return !(a.right + pad < b.left || b.right + pad < a.left ||
             a.bottom + pad < b.top || b.bottom + pad < a.top);
}

// Try right, left, above, below for each label; hide it only if every position overlaps
// another label or dot. Hidden labels reappear when zooming in.
function resolveLabelCollisions() {
    if (labelElements.length === 0) return;
    const mapRect = map.getContainer().getBoundingClientRect();
    const placed = [];
    // Sampled points along the route, so labels prefer a side that keeps them off the line
    const routePoints = routeLegs.flat().map(ll => {
        const p = map.latLngToContainerPoint(ll);
        return { x: mapRect.left + p.x, y: mapRect.top + p.y };
    });
    const hitsRoute = rect => routePoints.some(p =>
        p.x > rect.left - 2 && p.x < rect.right + 2 && p.y > rect.top - 2 && p.y < rect.bottom + 2);

    const dots = labelElements.map(l => {
        const p = map.latLngToContainerPoint(l.latlng);
        return {
            left: mapRect.left + p.x - MARKER_RADIUS, right: mapRect.left + p.x + MARKER_RADIUS,
            top: mapRect.top + p.y - MARKER_RADIUS, bottom: mapRect.top + p.y + MARKER_RADIUS
        };
    });

    labelElements.forEach((label, i) => {
        const iconEl = label.anchor.getElement();
        const el = iconEl && iconEl.firstElementChild;
        if (!el) return;
        el.classList.remove('hidden');

        // First choice: a position clear of labels, dots and the route.
        // Fallback: a position that only crosses the route.
        let fallback = null;
        const fits = LABEL_POSITIONS.some(position => {
            LABEL_POSITIONS.forEach(p => el.classList.toggle(p, p === position));
            const rect = el.getBoundingClientRect();
            const offscreen = rect.left < mapRect.left || rect.right > mapRect.right ||
                              rect.top < mapRect.top || rect.bottom > mapRect.bottom;
            const overlaps = placed.some(r => rectsOverlap(rect, r)) ||
                             dots.some((d, j) => j !== i && rectsOverlap(rect, d, 0));
            if (offscreen || overlaps) return false;
            if (hitsRoute(rect)) {
                if (!fallback) fallback = { position, rect };
                return false;
            }
            placed.push(rect);
            return true;
        });

        if (!fits && fallback) {
            LABEL_POSITIONS.forEach(p => el.classList.toggle(p, p === fallback.position));
            placed.push(fallback.rect);
        } else if (!fits) {
            LABEL_POSITIONS.forEach(p => el.classList.toggle(p, p === 'right'));
            el.classList.add('hidden');
        }
    });
}

function fitMapBounds(geojson) {
    let bounds = L.geoJSON(geojson).getBounds();
    map.fitBounds(bounds);
}

function renderMap() {
    clearMapLayers();

    const dataToShow = showSightsCheckbox.checked
        ? currentData
        : currentData.filter(d => d.type === 'accommodation');

    drawPolyline(dataToShow);

    const pointsGeojson = processDataToGeoJSON(dataToShow);
    drawMarkers(pointsGeojson);
    fitMapBounds(pointsGeojson);
    updateArrowVisibility();
    drawLabels(pointsGeojson);
}

function loadTripData(url) {
    d3.csv(url, filterCSV).then(function(data) {
        currentData = data;

        const hasSights = data.some(d => d.type !== 'accommodation');
        showSightsCheckbox.disabled = !hasSights;
        if (!hasSights) {
            showSightsCheckbox.checked = false;
        }

        renderMap();
    });
}

window.loadTripData = loadTripData;
