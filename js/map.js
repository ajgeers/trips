import { MAP_CONFIG, TILE_LAYER_CONFIG, POLYLINE_OPTIONS, ARROW_CONFIG } from './config.js';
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
let arrows = [];

tripSelector.addEventListener('change', function() {
    const selectedTrip = tripSelector.value;
    loadTripData(`./data/${selectedTrip}`);
});

showSightsCheckbox.addEventListener('change', function() {
    renderMap();
});

map.on('zoomend', updateArrowVisibility);

function clearMapLayers() {
    if (polylineLayer) map.removeLayer(polylineLayer);
    if (decoratorLayer) map.removeLayer(decoratorLayer);
    if (nonAccommodationLayer) map.removeLayer(nonAccommodationLayer);
    if (accommodationLayer) map.removeLayer(accommodationLayer);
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
    const routeLegs = getRouteLegs(data);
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
