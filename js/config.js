export const MAP_CONFIG = {
    zoomSnap: 0.5,
    worldCopyJump: true
};

export const TILE_LAYER_CONFIG = {
    url: 'https://api.mapbox.com/styles/v1/{id}/tiles/{z}/{x}/{y}?access_token={accessToken}',
    options: {
        attribution: '&copy; <a href="http://mapbox.com">Mapbox</a>, &copy; <a href="http://openstreetmap.org">OpenStreetMap</a>',
        id: 'mapbox/light-v10',
        accessToken: 'pk.eyJ1IjoiYWpnZWVycyIsImEiOiJjaWs5cHZmMWswZDJ6dmhrdTg3YnNidW44In0.QPU_FxLe89puMPjldiaFCg',
        tileSize: 512,
        zoomOffset: -1
    }
};

export const ROUTE_COLOR = '#C0392B';

export const POLYLINE_OPTIONS = {
    color: ROUTE_COLOR,
    weight: 3
};

// One arrowhead at the middle of each leg; legs shorter than minLegLength (px) get none
export const ARROW_CONFIG = {
    length: 9,
    width: 8,
    minLegLength: 60,
    color: ROUTE_COLOR
};

export const MARKER_COLORS = {
    accommodation: 'black',
    other: 'white'
};

// Visible dot size, and the larger invisible circle that receives clicks/taps
export const MARKER_RADIUS = 5;
export const MARKER_HIT_RADIUS = 8;
