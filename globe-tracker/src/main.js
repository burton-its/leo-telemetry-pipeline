import {
  CzmlDataSource,
  Cartesian3,
  Color,
  ConstantProperty,
  PolylineGlowMaterialProperty,
  HeadingPitchRange,
  CustomDataSource,
  Ion,
  ImageryLayer,
  IonWorldImageryStyle,
  Terrain,
  TimeInterval,
  Transforms,
  Viewer,
} from "cesium";

import "cesium/Build/Cesium/Widgets/widgets.css";
import "./style.css";


// Prep query for LEOs.
// TODO: Create add/remove functions.
const NORAD_IDS = [25544, 20580, 48274, 7530];
const QUERY = NORAD_IDS.map((id) => `ids=${id}`).join("&");

// Call LEO-Telemetry-API:
// ISS Ex: http://localhost:5173/api/get-tle-telemetry?&ids=25544
const CZML_URL = `/api/get-czml?${QUERY}`;

// Handle page updates:
const UPDATE_CZML = 30 * 60 * 1000;  // 30 minutes


// Retrieve token from .env:
const token = import.meta.env.VITE_CESIUM_ION_TOKEN;

if (!token) {
  throw new Error("Missing VITE_CESIUM_ION_TOKEN in .env file.");
}
Ion.defaultAccessToken = token;


// GLOBE RENDERING
const viewer = new Viewer("cesiumContainer", {
  terrain: Terrain.fromWorldTerrain({
    requestVertexNormals: true,
    requestWaterMask: true,
  }),
  baseLayer: ImageryLayer.fromWorldImagery({
    style: IonWorldImageryStyle.AERIAL_WITH_LABELS,
  }),
  animation: false,
  timeline: false,
  geocoder: false,
  infoBox: false,
});

viewer.scene.globe.enableLighting = true;
viewer.clock.shouldAnimate = true;  // Run clock despite hidden animation widget.


// Prep LEOs:
const satellites = new CzmlDataSource();
viewer.dataSources.add(satellites);
const reports = new CustomDataSource('APRS sender reports');
viewer.dataSources.add(reports);
let settings = null;
let lastFocus = 0;
let appearanceSignature = null;
let reportSignature = '';
const reportData = new Map();

function updateSatelliteAppearance() {
  const signature = JSON.stringify([settings.visible, settings.colors]);
  if (signature === appearanceSignature) {
    return;
  }
  appearanceSignature = signature;
  for (const id of NORAD_IDS) {
    const entity = satellites.entities.getById(`sat-${id}`);
    if (!entity) {
      continue;
    }
    entity.show = settings.visible.includes(id);
    const color = Color.fromCssColorString(settings.colors[id]);
    if (entity.point) {
      entity.point.color = new ConstantProperty(color);
    }
    if (entity.path) {
      entity.path.material = new PolylineGlowMaterialProperty({ color, glowPower: 0.2 });
    }
  }
}

function updateReportMarkers() {
  const signature = JSON.stringify(settings.positions);
  if (signature !== reportSignature) {
    reportSignature = signature;
    reports.entities.removeAll();
    reportData.clear();
    for (const report of settings.positions) {
      if (!Number.isFinite(report.latitude) || !Number.isFinite(report.longitude)) {
        continue;
      }
      if (Math.abs(report.latitude) > 90 || Math.abs(report.longitude) > 180) {
        continue;
      }
      const id = `report-${report.id}`;
      reportData.set(id, report);
      reports.entities.add({
        id,
        name: `APRS sender ${report.sender}`,
        position: Cartesian3.fromDegrees(report.longitude, report.latitude),
        point: { pixelSize: 7, color: Color.ORANGE, outlineColor: Color.BLACK, outlineWidth: 1 },
      });
    }
  }
}

function focusSelectedSatellite() {
  const selected = satellites.entities.getById(`sat-${settings.selected}`);
  if (selected && settings.focus !== lastFocus) {
    lastFocus = settings.focus;
    viewer.selectedEntity = selected;
    viewer.flyTo(selected, {
      duration: 1.2,
      offset: new HeadingPitchRange(0, -Math.PI / 2, 18000000),
    });
  }
}

function applySettings() {
  if (!settings) {
    return;
  }
  viewer.scene.globe.enableLighting = settings.lighting;
  updateSatelliteAppearance();
  updateReportMarkers();
  focusSelectedSatellite();
}

window.addEventListener('message', event => {
  if (event.origin !== window.location.origin || event.source !== window.parent) {
    return;
  }
  if (event.data?.type !== 'leo-settings') {
    return;
  }
  settings = event.data;
  applySettings();
});

viewer.selectedEntityChanged.addEventListener(entity => {
  if (!entity) {
    return;
  }
  if (entity.id.startsWith('sat-')) {
    window.parent.postMessage({ type: 'leo-selected', id: Number(entity.id.slice(4)) }, location.origin);
  } else if (reportData.has(entity.id)) {
    window.parent.postMessage({ type: 'leo-report', report: reportData.get(entity.id) }, location.origin);
  }
});

// Render LEOs:
const reload = async () => {

  try {

    // Load CZMLs:
    await satellites.load(CZML_URL);
    // Reloaded entities need their display settings reapplied.
    appearanceSignature = null;
    applySettings();

    // Fix satellite position using ICRF:
    // ICRF: International Celestial Reference Frame.
    // Reference: https://cesium.com/learn/cesiumjs/ref-doc/Transforms.html
    const {startTime: start, stopTime: stop} = satellites.clock;
    await Transforms.preloadIcrfFixed(new TimeInterval({start, stop}));
    
  } catch (err) {
    console.error("Failed to load CZML:", err);
  }
};


// The React dashboard owns the live orbital details panel.
reload();
setInterval(reload, UPDATE_CZML);
