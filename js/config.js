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

export const POLYLINE_OPTIONS = {
    color: 'black',
    weight: 1
};

export const ARROW_DECORATOR_CONFIG = {
    offset: 75,
    repeat: 150,
    pixelSize: 8,
    color: 'black'
};

export const MARKER_COLORS = {
    accommodation: 'black',
    other: 'white'
};

// Visible dot size, and the larger invisible circle that receives clicks/taps
export const MARKER_RADIUS = 5;
export const MARKER_HIT_RADIUS = 8;
