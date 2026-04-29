const STORAGE_KEY = "dji-waypoint-planner-state-v3";
const LIBRARY_STORAGE_KEY = "dji-waypoint-planner-library-v1";
const DEFAULT_CENTER = { lat: 20, lng: 0 };
const DEFAULT_ZOOM = 2;
const AIRCRAFT_NAME = "DJI Mini 5 Pro";
const WPML_SAFETY_VERSION = 2;
const ROUTE_ARROW_LIMIT = 120;
const FAST_WAYPOINT_RENDER_THRESHOLD = 260;
const GENERATION_POINT_HARD_LIMIT = 6000;
const FILE_SIZE_MB = {
  "12mp_jpg": 6,
  "48mp_jpg": 16,
  "48mp_raw_jpg": 85,
};
const GENERATED_MISSION_TYPES = new Set(["survey", "crosshatch", "corridor", "orbit", "five_way_orbit", "survey_rings"]);

const state = {
  aircraftName: AIRCRAFT_NAME,
  missionName: "Mini 5 Pro 专业任务",
  batteryProfile: "standard",
  standardFlightMinutes: 27,
  plusFlightMinutes: 42,
  safeWindowRatio: 75,
  defaultAltitude: 62,
  defaultSpeed: 7.9,
  defaultGimbalPitch: -69,
  flyToWaylineMode: "safely",
  exitOnRcLost: "goContinue",
  executeRcLostAction: "hover",
  takeoffSecurityHeight: 20,
  globalTransitionSpeed: 7.9,
  headingPathMode: "clockwise",
  useStraightLine: true,
  wpmlSafetyVersion: WPML_SAFETY_VERSION,
  cameraModel: "Mini 5 Pro 主广角",
  photoMode: "time",
  intervalSeconds: 4,
  intervalDistance: 7.85,
  burstCount: 1,
  imageQuality: "48mp_jpg",
  forwardOverlap: 80,
  sideOverlap: 80,
  routeAngle: 169,
  completionAction: "return_home",
  maxWaypointsPerMission: 500,
  minWaypointsPerMission: 20,
  crosshatchEnabled: true,
  hideVertices: false,
  fiveWayMode: true,
  surveyPattern: "snake",
  basemap: "osm",
  buildingHeight: 55,
  buildingDensity: 4,
  buildingStandoff: 35,
  corridorWidth: 80,
  homePoint: null,
  poi: null,
  poiAltitude: 35,
  poiLabel: "建筑中心",
  circleRadius: 120,
  locationLabel: "等待定位",
  drawMode: null,
  measureMode: false,
  measurePoints: [],
  waypoints: [],
  selectedWaypointId: null,
  batchSelectedWaypointIds: [],
  region: {
    type: null,
    points: [],
    center: null,
    radius: 120,
  },
  lastGeneration: {
    generator: "demo",
    mainLineCount: 0,
    areaMeters2: 0,
    perimeterMeters: 0,
  },
};

let missionLibrary = [];
let historyStack = [];
let historyPointer = -1;
let applyingHistory = false;
let waypointMenuState = {
  open: false,
  x: 0,
  y: 0,
};
let mapPointerState = {
  latlng: null,
  containerPoint: null,
  visible: false,
};
let boxSelectionState = {
  active: false,
  startLatLng: null,
  startContainerPoint: null,
};
let suspendHeavyMapOverlays = false;

const elements = {
  saveStatus: document.getElementById("save-status"),
  locationStatus: document.getElementById("location-status"),
  measureStatus: document.getElementById("measure-status"),
  homeStatus: document.getElementById("home-status"),
  poiStatus: document.getElementById("poi-status"),
  missionStats: document.getElementById("mission-stats"),
  drawStatus: document.getElementById("draw-status"),
  regionMeasurement: document.getElementById("region-measurement"),
  qualityChecks: document.getElementById("quality-checks"),
  segmentPreview: document.getElementById("segment-preview"),
  selectedWaypointLabel: document.getElementById("selected-waypoint-label"),
  waypointEditor: document.getElementById("waypoint-editor"),
  batchSelectionStatus: document.getElementById("batch-selection-status"),
  wpPrevDistance: document.getElementById("wp-prev-distance"),
  wpNextDistance: document.getElementById("wp-next-distance"),
  missionName: document.getElementById("mission-name"),
  basemapSelect: document.getElementById("basemap-select"),
  batteryProfile: document.getElementById("battery-profile"),
  standardFlightMinutes: document.getElementById("standard-flight-minutes"),
  plusFlightMinutes: document.getElementById("plus-flight-minutes"),
  safeWindowRatio: document.getElementById("safe-window-ratio"),
  defaultAltitude: document.getElementById("default-altitude"),
  defaultSpeed: document.getElementById("default-speed"),
  defaultGimbalPitch: document.getElementById("default-gimbal-pitch"),
  flyToWaylineMode: document.getElementById("fly-to-wayline-mode"),
  exitOnRcLost: document.getElementById("exit-on-rc-lost"),
  executeRcLostAction: document.getElementById("execute-rc-lost-action"),
  takeoffSecurityHeight: document.getElementById("takeoff-security-height"),
  globalTransitionSpeed: document.getElementById("global-transition-speed"),
  headingPathMode: document.getElementById("heading-path-mode"),
  useStraightLine: document.getElementById("use-straight-line"),
  routeAngle: document.getElementById("route-angle"),
  completionAction: document.getElementById("completion-action"),
  cameraModel: document.getElementById("camera-model"),
  photoMode: document.getElementById("photo-mode"),
  intervalSeconds: document.getElementById("interval-seconds"),
  intervalSecondsLabel: document.getElementById("interval-seconds-label"),
  intervalDistance: document.getElementById("interval-distance"),
  intervalDistanceLabel: document.getElementById("interval-distance-label"),
  burstCount: document.getElementById("burst-count"),
  burstCountLabel: document.getElementById("burst-count-label"),
  imageQuality: document.getElementById("image-quality"),
  forwardOverlap: document.getElementById("forward-overlap"),
  sideOverlap: document.getElementById("side-overlap"),
  maxWaypoints: document.getElementById("max-waypoints"),
  minWaypoints: document.getElementById("min-waypoints"),
  crosshatchEnabled: document.getElementById("crosshatch-enabled"),
  hideVertices: document.getElementById("hide-vertices"),
  fiveWayMode: document.getElementById("five-way-mode"),
  surveyPattern: document.getElementById("survey-pattern"),
  circleRadius: document.getElementById("circle-radius"),
  buildingHeight: document.getElementById("building-height"),
  buildingDensity: document.getElementById("building-density"),
  buildingStandoff: document.getElementById("building-standoff"),
  corridorWidth: document.getElementById("corridor-width"),
  poiAltitude: document.getElementById("poi-altitude"),
  poiLabel: document.getElementById("poi-label"),
  importJson: document.getElementById("import-json"),
  wpLat: document.getElementById("wp-lat"),
  wpLng: document.getElementById("wp-lng"),
  wpAltitude: document.getElementById("wp-altitude"),
  wpSpeed: document.getElementById("wp-speed"),
  wpHeading: document.getElementById("wp-heading"),
  wpGimbal: document.getElementById("wp-gimbal"),
  wpActionType: document.getElementById("wp-action-type"),
  wpPhotoMode: document.getElementById("wp-photo-mode"),
  wpPhotoInterval: document.getElementById("wp-photo-interval"),
  wpPhotoIntervalLabel: document.getElementById("wp-photo-interval-label"),
  wpPhotoQuality: document.getElementById("wp-photo-quality"),
  wpColor: document.getElementById("wp-color"),
  wpAction: document.getElementById("wp-action"),
  missionLibrary: document.getElementById("mission-library"),
  undoAction: document.getElementById("undo-action"),
  redoAction: document.getElementById("redo-action"),
  openWaypointMenu: document.getElementById("open-waypoint-menu"),
  waypointMenu: document.getElementById("waypoint-menu"),
  waypointMenuTitle: document.getElementById("waypoint-menu-title"),
  closeWaypointMenu: document.getElementById("close-waypoint-menu"),
  inheritGlobalCamera: document.getElementById("inherit-global-camera"),
  pruneWaypoints: document.getElementById("prune-waypoints"),
  centerLatestWaypoint: document.getElementById("center-latest-waypoint"),
  undoPolygonPoint: document.getElementById("undo-polygon-point"),
  exportDjiFlyBundle: document.getElementById("export-dji-fly-bundle"),
  toggleBoxSelect: document.getElementById("toggle-box-select"),
  clearBoxSelection: document.getElementById("clear-box-selection"),
  clearAll: document.getElementById("clear-all"),
};

const sidebar = document.querySelector(".sidebar");

const map = L.map("map", {
  zoomControl: true,
  preferCanvas: true,
}).setView([DEFAULT_CENTER.lat, DEFAULT_CENTER.lng], DEFAULT_ZOOM);

const mapCursorElement = document.createElement("div");
mapCursorElement.className = "map-cursor-ball hidden";
map.getContainer().appendChild(mapCursorElement);

const batchWaypointPopup = document.createElement("div");
batchWaypointPopup.className = "batch-waypoint-popup hidden";
batchWaypointPopup.innerHTML = `
  <div class="batch-waypoint-popup-head">
    <strong id="batch-popup-title">框选航点</strong>
    <button id="close-batch-popup" class="ghost-btn" type="button">关闭</button>
  </div>
  <div class="grid three">
    <label class="field">
      <span>高度 (m)</span>
      <input id="batch-altitude" type="number" step="1" placeholder="保持不变" />
    </label>
    <label class="field">
      <span>速度 (m/s)</span>
      <input id="batch-speed" type="number" step="0.1" placeholder="保持不变" />
    </label>
    <label class="field">
      <span>颜色</span>
      <input id="batch-color" type="color" value="#1c867e" />
    </label>
  </div>
  <div class="button-row wrap compact">
    <button id="apply-batch-waypoints" class="primary-btn" type="button">应用到框选航点</button>
    <button id="clear-batch-waypoints" class="ghost-btn" type="button">取消框选</button>
  </div>
`;
map.getContainer().appendChild(batchWaypointPopup);

const batchPopupElements = {
  title: batchWaypointPopup.querySelector("#batch-popup-title"),
  altitude: batchWaypointPopup.querySelector("#batch-altitude"),
  speed: batchWaypointPopup.querySelector("#batch-speed"),
  color: batchWaypointPopup.querySelector("#batch-color"),
  apply: batchWaypointPopup.querySelector("#apply-batch-waypoints"),
  clear: batchWaypointPopup.querySelector("#clear-batch-waypoints"),
  close: batchWaypointPopup.querySelector("#close-batch-popup"),
};

L.control.scale({
  metric: true,
  imperial: false,
  maxWidth: 140,
}).addTo(map);

if (sidebar) {
  L.DomEvent.disableScrollPropagation(sidebar);
  L.DomEvent.disableClickPropagation(sidebar);
  ["pointerdown", "pointermove", "touchstart", "touchmove", "wheel"].forEach((eventName) => {
    sidebar.addEventListener(
      eventName,
      (event) => {
        event.stopPropagation();
      },
      { passive: true },
    );
  });
}

const onlineLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 20,
  maxNativeZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
});

const imageryLayer = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
  maxZoom: 20,
  maxNativeZoom: 19,
  attribution:
    "Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community",
});

const imageryLabelsLayer = L.tileLayer(
  "https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
  {
    maxZoom: 20,
    maxNativeZoom: 19,
    attribution: "Labels &copy; Esri",
    pane: "overlayPane",
  },
);

const LocalGridLayer = L.GridLayer.extend({
  createTile(coords) {
    const tile = L.DomUtil.create("div", "offline-tile");
    tile.innerHTML = `<div class="offline-tile-label">LOCAL GRID<br>Z${coords.z} X${coords.x} Y${coords.y}</div>`;
    return tile;
  },
});

const offlineLayer = new LocalGridLayer();
onlineLayer.addTo(map);

const routeHaloLine = L.polyline([], {
  color: "rgba(12, 18, 22, 0.78)",
  weight: 8,
  opacity: 0.9,
  lineCap: "round",
  lineJoin: "round",
}).addTo(map);

const routeLine = L.polyline([], {
  color: "#18a096",
  weight: 4,
  opacity: 0.96,
  lineCap: "round",
  lineJoin: "round",
}).addTo(map);

const routeDirectionLayer = L.layerGroup().addTo(map);
const regionLayer = L.layerGroup().addTo(map);
const regionInsetLayer = L.layerGroup().addTo(map);
const regionVertexLayer = L.layerGroup().addTo(map);
const regionEditLayer = L.layerGroup().addTo(map);
const waypointLayer = L.layerGroup().addTo(map);
const measureLayer = L.layerGroup().addTo(map);
const homeLayer = L.layerGroup().addTo(map);
const poiLayer = L.layerGroup().addTo(map);
const drawPreviewLayer = L.layerGroup().addTo(map);
const mapCursorLayer = L.layerGroup().addTo(map);
const boxSelectionLayer = L.layerGroup().addTo(map);

function normalizeAngle(angle) {
  return ((angle % 360) + 360) % 360;
}

function toRadians(value) {
  return (value * Math.PI) / 180;
}

function toDegrees(value) {
  return (value * 180) / Math.PI;
}

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function formatNumber(value, digits = 1) {
  return Number(value || 0).toFixed(digits);
}

function formatArea(areaMeters2) {
  if (areaMeters2 >= 1_000_000) {
    return `${formatNumber(areaMeters2 / 1_000_000, 2)} km²`;
  }
  return `${formatNumber(areaMeters2, 0)} m²`;
}

function formatDistance(distanceMeters) {
  if (distanceMeters >= 1000) {
    return `${formatNumber(distanceMeters / 1000, 2)} km`;
  }
  return `${formatNumber(distanceMeters, 1)} m`;
}

function formatDuration(minutes) {
  const totalSeconds = Math.max(Math.round(minutes * 60), 0);
  const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, "0");
  const mins = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, "0");
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${hours}:${mins}:${seconds}`;
}

function formatStorage(megabytes) {
  if (megabytes >= 1024) {
    return `${formatNumber(megabytes / 1024, 2)} GB`;
  }
  return `${formatNumber(megabytes, 0)} MB`;
}

function formatDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "未知时间";
  }
  return date.toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function completionActionLabel(value = state.completionAction) {
  if (value === "land") {
    return "降落";
  }
  if (value === "hover") {
    return "悬停";
  }
  return "返航";
}

function flyToWaylineLabel(value = state.flyToWaylineMode) {
  return value === "pointToPoint" ? "点到点" : "安全模式";
}

function rcLostSummaryLabel() {
  if (state.exitOnRcLost === "goContinue") {
    return "失联后继续任务";
  }
  if (state.executeRcLostAction === "landing") {
    return "失联后立即降落";
  }
  if (state.executeRcLostAction === "goBack") {
    return "失联后返航";
  }
  return "失联后悬停";
}

function defaultTakeoffSecurityHeight() {
  return Math.max(Math.round((Number(state.defaultAltitude) || 20) * 0.3), 20);
}

function defaultPhotoIntervalForMode(mode) {
  if (mode === "distance") {
    return Math.max(Number(state.intervalDistance) || 7.85, 0.1);
  }
  if (mode === "waypoint" || mode === "none") {
    return 1;
  }
  return Math.max(Number(state.intervalSeconds) || 4, 0.1);
}

function haversineMeters(pointA, pointB) {
  const earthRadius = 6371000;
  const dLat = toRadians(pointB.lat - pointA.lat);
  const dLng = toRadians(pointB.lng - pointA.lng);
  const lat1 = toRadians(pointA.lat);
  const lat2 = toRadians(pointB.lat);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function bearingDegrees(pointA, pointB) {
  const lat1 = toRadians(pointA.lat);
  const lat2 = toRadians(pointB.lat);
  const dLng = toRadians(pointB.lng - pointA.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return normalizeAngle(toDegrees(Math.atan2(y, x)));
}

function segmentScreenAngle(pointA, pointB) {
  const pointAPixel = map.latLngToLayerPoint([pointA.lat, pointA.lng]);
  const pointBPixel = map.latLngToLayerPoint([pointB.lat, pointB.lng]);
  return toDegrees(Math.atan2(pointBPixel.y - pointAPixel.y, pointBPixel.x - pointAPixel.x));
}

function metersToLat(offsetMeters) {
  return offsetMeters / 111320;
}

function metersToLng(offsetMeters, latitude) {
  return offsetMeters / (111320 * Math.cos(toRadians(latitude)));
}

function offsetPoint(center, eastMeters, northMeters) {
  return {
    lat: center.lat + metersToLat(northMeters),
    lng: center.lng + metersToLng(eastMeters, center.lat),
  };
}

function latLngToLocal(point, origin) {
  return {
    x: (point.lng - origin.lng) * 111320 * Math.cos(toRadians(origin.lat)),
    y: (point.lat - origin.lat) * 111320,
  };
}

function localToLatLng(point, origin) {
  return {
    lat: origin.lat + point.y / 111320,
    lng: origin.lng + point.x / (111320 * Math.cos(toRadians(origin.lat))),
  };
}

function rotatePoint(point, angleDegrees) {
  const radians = toRadians(angleDegrees);
  return {
    x: point.x * Math.cos(radians) - point.y * Math.sin(radians),
    y: point.x * Math.sin(radians) + point.y * Math.cos(radians),
  };
}

function averagePoint(points) {
  const totals = points.reduce(
    (sum, point) => ({
      lat: sum.lat + point.lat,
      lng: sum.lng + point.lng,
    }),
    { lat: 0, lng: 0 },
  );
  return {
    lat: totals.lat / points.length,
    lng: totals.lng / points.length,
  };
}

function polygonAreaLocal(localPoints) {
  if (localPoints.length < 3) {
    return 0;
  }

  let area = 0;
  for (let index = 0; index < localPoints.length; index += 1) {
    const current = localPoints[index];
    const next = localPoints[(index + 1) % localPoints.length];
    area += current.x * next.y - next.x * current.y;
  }
  return Math.abs(area) / 2;
}

function polygonSignedAreaLocal(localPoints) {
  if (localPoints.length < 3) {
    return 0;
  }

  let area = 0;
  for (let index = 0; index < localPoints.length; index += 1) {
    const current = localPoints[index];
    const next = localPoints[(index + 1) % localPoints.length];
    area += current.x * next.y - next.x * current.y;
  }
  return area / 2;
}

function polygonPerimeterMeters(points) {
  if (points.length < 2) {
    return 0;
  }

  let total = 0;
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    const next = points[(index + 1) % points.length];
    total += haversineMeters(current, next);
  }
  return total;
}

function roundLatLng(latlng) {
  return {
    lat: Number(latlng.lat.toFixed(6)),
    lng: Number(latlng.lng.toFixed(6)),
  };
}

function layerPointDistance(pointA, pointB) {
  const a = map.latLngToLayerPoint([pointA.lat, pointA.lng]);
  const b = map.latLngToLayerPoint([pointB.lat, pointB.lng]);
  return a.distanceTo(b);
}

function polygonClosureTarget(latlng) {
  if (state.region.type !== "polygon" || state.region.points.length < 3) {
    return null;
  }

  const firstPoint = state.region.points[0];
  const pointerPoint = roundLatLng(latlng);
  return layerPointDistance(firstPoint, pointerPoint) <= 20 ? firstPoint : null;
}

function polygonOrientation(points) {
  if (points.length < 3) {
    return 1;
  }
  const origin = centroid(points);
  const local = points.map((point) => latLngToLocal(point, origin));
  return polygonSignedAreaLocal(local) >= 0 ? 1 : -1;
}

function inwardOffsetSegment(pointA, pointB, orientation, insetMeters = 3) {
  const localB = latLngToLocal(pointB, pointA);
  const length = Math.hypot(localB.x, localB.y);
  if (length < 0.01) {
    return [pointA, pointB];
  }

  const normal =
    orientation >= 0
      ? { x: -localB.y / length, y: localB.x / length }
      : { x: localB.y / length, y: -localB.x / length };

  return [
    localToLatLng({ x: normal.x * insetMeters, y: normal.y * insetMeters }, pointA),
    localToLatLng({ x: localB.x + normal.x * insetMeters, y: localB.y + normal.y * insetMeters }, pointA),
  ];
}

function closestPolygonEdgeIndex(latlng) {
  if (state.region.type !== "polygon" || state.region.points.length < 2) {
    return -1;
  }

  const clickPoint = map.latLngToLayerPoint([latlng.lat, latlng.lng]);
  let bestIndex = -1;
  let bestDistance = Number.POSITIVE_INFINITY;
  const segmentCount = Math.max(state.region.points.length - 1, 0);

  for (let index = 0; index < segmentCount; index += 1) {
    const current = state.region.points[index];
    const next = state.region.points[(index + 1) % state.region.points.length];
    const a = map.latLngToLayerPoint([current.lat, current.lng]);
    const b = map.latLngToLayerPoint([next.lat, next.lng]);
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const abLengthSquared = abx * abx + aby * aby;
    if (!abLengthSquared) {
      continue;
    }
    const apx = clickPoint.x - a.x;
    const apy = clickPoint.y - a.y;
    const t = clamp((apx * abx + apy * aby) / abLengthSquared, 0, 1);
    const projectedX = a.x + abx * t;
    const projectedY = a.y + aby * t;
    const distance = Math.hypot(clickPoint.x - projectedX, clickPoint.y - projectedY);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = index;
    }
  }

  return bestDistance <= 28 ? bestIndex : -1;
}

function insertPolygonPoint(segmentIndex, latlng) {
  if (state.region.type !== "polygon") {
    return;
  }
  state.region.points.splice(segmentIndex + 1, 0, roundLatLng(latlng));
  const metrics = currentRegionMetrics();
  state.lastGeneration.areaMeters2 = metrics.areaMeters2;
  state.lastGeneration.perimeterMeters = metrics.perimeterMeters;
  drawStatusText(`已在边 ${segmentIndex + 1} 后插入一个顶点`);
  persistState();
  render();
}

function removePolygonPoint(index) {
  if (state.region.type !== "polygon" || !state.region.points[index]) {
    return;
  }
  const minimumPoints = state.drawMode === "polygon" ? 1 : 3;
  if (state.region.points.length <= minimumPoints) {
    window.alert(state.drawMode === "polygon" ? "至少保留 1 个点继续绘制。" : "多边形至少保留 3 个顶点。");
    return;
  }
  state.region.points.splice(index, 1);
  const metrics = currentRegionMetrics();
  state.lastGeneration.areaMeters2 = metrics.areaMeters2;
  state.lastGeneration.perimeterMeters = metrics.perimeterMeters;
  drawStatusText(`已删除顶点 ${index + 1}`);
  persistState();
  render();
}

function calculateCoverageMetrics() {
  const altitude = Number(state.defaultAltitude) || 1;
  const qualityFactor = state.imageQuality === "12mp_jpg" ? 2 : 1;
  const gsdCm = altitude * 0.0358064516 * qualityFactor;
  const footprintForward = altitude * 0.6330645161;
  const footprintSide = altitude * 1.4419354839;
  const forwardSpacing = Math.max(footprintForward * (1 - state.forwardOverlap / 100), 0.8);
  const sideSpacing = Math.max(footprintSide * (1 - state.sideOverlap / 100), 0.8);
  return {
    gsdCm,
    footprintForward,
    footprintSide,
    forwardSpacing,
    sideSpacing,
  };
}

function getPracticalFlightMinutes() {
  return state.batteryProfile === "plus"
    ? Number(state.plusFlightMinutes)
    : Number(state.standardFlightMinutes);
}

function getUsableWindowMinutes() {
  return getPracticalFlightMinutes() * (Number(state.safeWindowRatio) / 100);
}

function effectivePhotoModeForWaypoint(waypoint) {
  return waypoint.photoMode && waypoint.photoMode !== "inherit" ? waypoint.photoMode : state.photoMode;
}

function effectivePhotoQualityForWaypoint(waypoint) {
  return waypoint.photoQuality && waypoint.photoQuality !== "inherit"
    ? waypoint.photoQuality
    : state.imageQuality;
}

function effectivePhotoIntervalForWaypoint(waypoint, mode) {
  const raw = Number(waypoint.photoInterval);
  if (!waypoint.photoMode || waypoint.photoMode === "inherit") {
    return defaultPhotoIntervalForMode(mode);
  }

  if (mode === "distance") {
    return Math.max(raw || defaultPhotoIntervalForMode(mode), 0.1);
  }
  if (mode === "time") {
    return Math.max(raw || defaultPhotoIntervalForMode(mode), 0.1);
  }
  return Math.max(raw || 1, 1);
}

function triggerShotCountForWaypoint(waypoint = null) {
  if (waypoint && effectivePhotoModeForWaypoint(waypoint) === "waypoint") {
    return Math.max(Math.round(Number(waypoint.photoInterval) || Number(state.burstCount) || 1), 1);
  }
  return Math.max(Math.round(Number(state.burstCount) || 1), 1);
}

function headingDeltaDegrees(a, b) {
  const delta = Math.abs(normalizeAngle(a) - normalizeAngle(b));
  return Math.min(delta, 360 - delta);
}

function waypointIsRedundant(previous, current, next) {
  const directDistance = haversineMeters(previous, next);
  const viaDistance = haversineMeters(previous, current) + haversineMeters(current, next);
  if (directDistance < 1) {
    return true;
  }

  const overhead = viaDistance - directDistance;
  const incomingHeading = bearingDegrees(previous, current);
  const outgoingHeading = bearingDegrees(current, next);
  const turnDelta = headingDeltaDegrees(incomingHeading, outgoingHeading);

  return overhead <= Math.max(directDistance * 0.015, 0.8) && turnDelta <= 6;
}

function totalDistanceMetersForWaypoints(waypoints) {
  let total = 0;
  for (let index = 1; index < waypoints.length; index += 1) {
    total += haversineMeters(waypoints[index - 1], waypoints[index]);
  }
  return total;
}

function totalDistanceMeters() {
  return totalDistanceMetersForWaypoints(state.waypoints);
}

function homeTransitionMetricsForWaypoints(waypoints) {
  if (!state.homePoint || !waypoints.length) {
    return {
      outboundDistanceMeters: 0,
      inboundDistanceMeters: 0,
      totalDistanceMeters: 0,
      outboundMinutes: 0,
      inboundMinutes: 0,
      totalMinutes: 0,
    };
  }

  const transitionSpeed = Math.max(Number(state.globalTransitionSpeed) || Number(state.defaultSpeed) || 1, 1);
  const outboundDistanceMeters = haversineMeters(state.homePoint, waypoints[0]);
  const inboundDistanceMeters =
    state.completionAction === "return_home"
      ? haversineMeters(waypoints[waypoints.length - 1], state.homePoint)
      : 0;

  const outboundMinutes = outboundDistanceMeters / transitionSpeed / 60;
  const inboundMinutes = inboundDistanceMeters / transitionSpeed / 60;

  return {
    outboundDistanceMeters,
    inboundDistanceMeters,
    totalDistanceMeters: outboundDistanceMeters + inboundDistanceMeters,
    outboundMinutes,
    inboundMinutes,
    totalMinutes: outboundMinutes + inboundMinutes,
  };
}

function estimateDurationMinutesForWaypoints(waypoints) {
  if (!waypoints.length) {
    return 0;
  }

  let totalSeconds = 0;
  for (let index = 1; index < waypoints.length; index += 1) {
    const current = waypoints[index - 1];
    const next = waypoints[index];
    const segmentDistance = haversineMeters(current, next);
    const speed = Math.max(Number(current.speed) || Number(state.defaultSpeed) || 0.5, 0.5);
    totalSeconds += segmentDistance / speed;
  }
  return totalSeconds / 60 + homeTransitionMetricsForWaypoints(waypoints).totalMinutes;
}

function estimateDurationMinutes() {
  return estimateDurationMinutesForWaypoints(state.waypoints);
}

function estimatePhotoPlanForWaypoints(waypoints) {
  const byQuality = {
    "12mp_jpg": 0,
    "48mp_jpg": 0,
    "48mp_raw_jpg": 0,
  };

  if (!waypoints.length) {
    return { total: 0, byQuality };
  }

  waypoints.forEach((waypoint, index) => {
    const mode = effectivePhotoModeForWaypoint(waypoint);
    const quality = effectivePhotoQualityForWaypoint(waypoint);
    const next = waypoints[index + 1];
    let triggerCount = 0;

    if (mode === "none") {
      return;
    }

    if (mode === "waypoint") {
      triggerCount = 1;
    } else if (next) {
      const segmentDistance = haversineMeters(waypoint, next);
      const segmentSpeed = Math.max(Number(waypoint.speed) || Number(state.defaultSpeed) || 0.5, 0.5);
      const segmentDuration = segmentDistance / segmentSpeed;
      if (mode === "time") {
        triggerCount = Math.max(
          Math.ceil(segmentDuration / effectivePhotoIntervalForWaypoint(waypoint, mode)),
          1,
        );
      } else if (mode === "distance") {
        triggerCount = Math.max(
          Math.ceil(segmentDistance / effectivePhotoIntervalForWaypoint(waypoint, mode)),
          1,
        );
      }
    }

    byQuality[quality] = (byQuality[quality] || 0) + triggerCount * triggerShotCountForWaypoint(waypoint);
  });

  return {
    total: Object.values(byQuality).reduce((sum, value) => sum + value, 0),
    byQuality,
  };
}

function estimatePhotoPlan() {
  return estimatePhotoPlanForWaypoints(state.waypoints);
}

function estimatePhotoCount() {
  return estimatePhotoPlan().total;
}

function estimateStorageMbForWaypoints(waypoints) {
  const plan = estimatePhotoPlanForWaypoints(waypoints);
  return Object.entries(plan.byQuality).reduce(
    (sum, [quality, count]) => sum + count * (FILE_SIZE_MB[quality] || FILE_SIZE_MB["48mp_jpg"]),
    0,
  );
}

function estimateStorageMb() {
  return estimateStorageMbForWaypoints(state.waypoints);
}

function computeSegmentCount() {
  return splitMissions().length;
}

function currentRegionBoundary() {
  if (state.region.type === "polygon" && state.region.points.length >= 3) {
    return state.region.points;
  }

  if (state.region.type === "circle" && state.region.center) {
    const count = 72;
    const points = [];
    for (let index = 0; index < count; index += 1) {
      const angle = (360 / count) * index;
      points.push(
        offsetPoint(
          state.region.center,
          Math.cos(toRadians(angle)) * state.region.radius,
          Math.sin(toRadians(angle)) * state.region.radius,
        ),
      );
    }
    return points;
  }

  return [];
}

function currentRegionMetrics() {
  const boundary = currentRegionBoundary();
  if (!boundary.length) {
    return { areaMeters2: 0, perimeterMeters: 0 };
  }
  if (state.region.type === "circle" && state.region.center) {
    return {
      areaMeters2: Math.PI * state.region.radius * state.region.radius,
      perimeterMeters: 2 * Math.PI * state.region.radius,
    };
  }
  const origin = averagePoint(boundary);
  const local = boundary.map((point) => latLngToLocal(point, origin));
  return {
    areaMeters2: polygonAreaLocal(local),
    perimeterMeters: polygonPerimeterMeters(boundary),
  };
}

function updateRegionMeasurement() {
  const metrics = currentRegionMetrics();
  if (!metrics.areaMeters2) {
    elements.regionMeasurement.value = "等待区域";
    return;
  }
  elements.regionMeasurement.value = `${formatArea(metrics.areaMeters2)} / 周长 ${formatDistance(metrics.perimeterMeters)}`;
}

function syncDrawStatusFromState() {
  if (state.drawMode === "poi") {
    drawStatusText("点击地图设置 POI 目标中心");
    return;
  }
  if (state.drawMode === "polygon") {
    drawStatusText(`绘制多边形中，当前 ${state.region.points.length} 个顶点，可拖点改形状 / 点边插点 / 拖回起点附近自动闭合`);
    return;
  }
  if (state.drawMode === "polygon-closed") {
    drawStatusText(`多边形已闭合，仍可继续拖点改形状，点边上的 + 或直接点边附近继续插点`);
    return;
  }
  if (state.drawMode === "circle-center") {
    drawStatusText("等待设置圆心");
    return;
  }
  if (state.drawMode === "circle-radius") {
    drawStatusText("等待设置圆形半径");
    return;
  }
  if (state.region.type === "polygon" && state.region.points.length >= 3) {
    drawStatusText(`多边形区域 ${state.region.points.length} 个顶点`);
    return;
  }
  if (state.region.type === "circle" && state.region.center) {
    drawStatusText(`圆形区域 半径 ${Math.round(state.region.radius)} m`);
    return;
  }
  drawStatusText("未绘制区域");
}

function renderPoi() {
  poiLayer.clearLayers();
  if (!state.poi) {
    elements.poiStatus.textContent = "未设置";
    return;
  }

  elements.poiStatus.textContent = `${state.poiLabel || "目标"} ${state.poi.lat.toFixed(4)}, ${state.poi.lng.toFixed(4)}`;
  L.circleMarker([state.poi.lat, state.poi.lng], {
    radius: 8,
    color: "#8c5d18",
    fillColor: "#d89b2a",
    fillOpacity: 0.9,
    weight: 2,
  })
    .bindTooltip(`${state.poiLabel || "POI"} / ${formatNumber(state.poiAltitude, 0)} m`, {
      direction: "top",
    })
    .addTo(poiLayer);
}

function renderHomePoint() {
  homeLayer.clearLayers();
  if (state.drawMode === "home") {
    elements.homeStatus.textContent = state.homePoint ? "点击地图重新设置" : "点击地图设置";
  }
  if (!state.homePoint) {
    if (state.drawMode !== "home") {
      elements.homeStatus.textContent = "未设置";
    }
    return;
  }

  elements.homeStatus.textContent = `${state.homePoint.lat.toFixed(4)}, ${state.homePoint.lng.toFixed(4)}`;
  L.circleMarker([state.homePoint.lat, state.homePoint.lng], {
    radius: 8,
    color: "#126e68",
    fillColor: "#19a296",
    fillOpacity: 0.9,
    weight: 2,
  })
    .bindTooltip("Home Point / 起飞点", { direction: "top" })
    .addTo(homeLayer);
}

function setHomePointFromPoint(point) {
  state.drawMode = null;
  state.homePoint = {
    lat: Number(point.lat.toFixed(6)),
    lng: Number(point.lng.toFixed(6)),
  };
  persistState();
  render();
}

function startHomePointPlacement() {
  state.drawMode = "home";
  renderHomePoint();
}

function useMapCenterAsHomePoint() {
  setHomePointFromPoint(map.getCenter());
}

function clearHomePoint() {
  if (!state.homePoint) {
    return;
  }
  if (!window.confirm("确认清空当前起飞点 / Home Point 吗？")) {
    return;
  }
  state.drawMode = null;
  state.homePoint = null;
  persistState();
  render();
}

function measurementTotalDistance() {
  let total = 0;
  for (let index = 1; index < state.measurePoints.length; index += 1) {
    total += haversineMeters(state.measurePoints[index - 1], state.measurePoints[index]);
  }
  return total;
}

function renderMeasure() {
  measureLayer.clearLayers();
  if (!state.measurePoints.length) {
    elements.measureStatus.textContent = state.measureMode ? "点击地图开始测距" : "未开始";
    return;
  }

  const latLngs = state.measurePoints.map((point) => [point.lat, point.lng]);
  L.polyline(latLngs, {
    color: "#b5482f",
    weight: 3,
    opacity: 0.9,
    dashArray: "8 8",
  }).addTo(measureLayer);

  state.measurePoints.forEach((point, index) => {
    L.circleMarker([point.lat, point.lng], {
      radius: 5,
      color: "#b5482f",
      fillColor: "#b5482f",
      fillOpacity: 0.85,
      weight: 1,
    })
      .bindTooltip(`M${index + 1}`, { direction: "top" })
      .addTo(measureLayer);
  });

  elements.measureStatus.textContent = `${formatDistance(measurementTotalDistance())} / ${state.measurePoints.length} 点`;
}

function getCurrentBasemapLayer() {
  if (state.basemap === "grid") {
    return offlineLayer;
  }
  if (state.basemap === "imagery" || state.basemap === "hybrid") {
    return imageryLayer;
  }
  return onlineLayer;
}

function setBasemap(value, options = {}) {
  const { persist = true } = options;
  state.basemap = value;
  [onlineLayer, imageryLayer, imageryLabelsLayer, offlineLayer].forEach((layer) => {
    if (map.hasLayer(layer)) {
      map.removeLayer(layer);
    }
  });
  getCurrentBasemapLayer().addTo(map);
  if (state.basemap === "hybrid") {
    imageryLabelsLayer.addTo(map);
  }
  if (persist) {
    persistState();
  }
}

function drawStatusText(text) {
  elements.drawStatus.textContent = text;
}

function serializeState() {
  return {
    schemaVersion: 4,
    aircraftName: state.aircraftName,
    missionName: state.missionName,
    batteryProfile: state.batteryProfile,
    standardFlightMinutes: state.standardFlightMinutes,
    plusFlightMinutes: state.plusFlightMinutes,
    safeWindowRatio: state.safeWindowRatio,
    defaultAltitude: state.defaultAltitude,
    defaultSpeed: state.defaultSpeed,
    defaultGimbalPitch: state.defaultGimbalPitch,
    flyToWaylineMode: state.flyToWaylineMode,
    exitOnRcLost: state.exitOnRcLost,
    executeRcLostAction: state.executeRcLostAction,
    takeoffSecurityHeight: state.takeoffSecurityHeight,
    globalTransitionSpeed: state.globalTransitionSpeed,
    headingPathMode: state.headingPathMode,
    useStraightLine: state.useStraightLine,
    wpmlSafetyVersion: state.wpmlSafetyVersion,
    cameraModel: state.cameraModel,
    photoMode: state.photoMode,
    intervalSeconds: state.intervalSeconds,
    intervalDistance: state.intervalDistance,
    burstCount: state.burstCount,
    imageQuality: state.imageQuality,
    forwardOverlap: state.forwardOverlap,
    sideOverlap: state.sideOverlap,
    routeAngle: state.routeAngle,
    completionAction: state.completionAction,
    maxWaypointsPerMission: state.maxWaypointsPerMission,
    minWaypointsPerMission: state.minWaypointsPerMission,
    crosshatchEnabled: state.crosshatchEnabled,
    hideVertices: state.hideVertices,
    fiveWayMode: state.fiveWayMode,
    surveyPattern: state.surveyPattern,
    basemap: state.basemap,
    buildingHeight: state.buildingHeight,
    buildingDensity: state.buildingDensity,
    buildingStandoff: state.buildingStandoff,
    corridorWidth: state.corridorWidth,
    homePoint: state.homePoint,
    poi: state.poi,
    poiAltitude: state.poiAltitude,
    poiLabel: state.poiLabel,
    circleRadius: state.circleRadius,
    locationLabel: state.locationLabel,
    measurePoints: state.measurePoints,
    region: state.region,
    lastGeneration: state.lastGeneration,
    waypoints: state.waypoints,
  };
}

function serializedStateSnapshot() {
  return JSON.stringify(serializeState());
}

function ensureStateShape() {
  if (!state.region) {
    state.region = { type: null, points: [], center: null, radius: 120 };
  }
  if (!Array.isArray(state.region.points)) {
    state.region.points = [];
  }
  if (!Array.isArray(state.measurePoints)) {
    state.measurePoints = [];
  }
  if (!state.lastGeneration) {
    state.lastGeneration = { generator: "manual", mainLineCount: 0, areaMeters2: 0, perimeterMeters: 0 };
  }
  if (!Array.isArray(state.waypoints)) {
    state.waypoints = [];
  }
  state.waypoints = state.waypoints.map((waypoint) => ({
    ...waypoint,
    color: waypoint.color || "#1c867e",
    photoMode: waypoint.photoMode ?? "inherit",
    photoQuality: waypoint.photoQuality ?? "inherit",
    photoInterval:
      Number(waypoint.photoInterval) ||
      defaultPhotoIntervalForMode((waypoint.photoMode && waypoint.photoMode !== "inherit") ? waypoint.photoMode : state.photoMode),
  }));
  if (!Array.isArray(state.batchSelectedWaypointIds)) {
    state.batchSelectedWaypointIds = [];
  }
  if (!state.flyToWaylineMode) {
    state.flyToWaylineMode = "safely";
  }
  if (!state.exitOnRcLost) {
    state.exitOnRcLost = "goContinue";
  }
  if (!state.executeRcLostAction) {
    state.executeRcLostAction = "hover";
  }
  if (!state.headingPathMode) {
    state.headingPathMode = "clockwise";
  }
  if (!state.surveyPattern) {
    state.surveyPattern = "snake";
  }
  const savedWpmlSafetyVersion = Number(state.wpmlSafetyVersion) || 0;
  if (savedWpmlSafetyVersion < WPML_SAFETY_VERSION) {
    state.useStraightLine = true;
  } else if (typeof state.useStraightLine !== "boolean") {
    state.useStraightLine = true;
  }
  state.wpmlSafetyVersion = WPML_SAFETY_VERSION;
  state.takeoffSecurityHeight = Math.max(Number(state.takeoffSecurityHeight) || defaultTakeoffSecurityHeight(), 2);
  state.globalTransitionSpeed = Math.max(Number(state.globalTransitionSpeed) || Number(state.defaultSpeed) || 7.9, 1);
  state.circleRadius = Number(state.circleRadius) || 120;
  state.corridorWidth = Number(state.corridorWidth) || 80;
  if (state.homePoint && (typeof state.homePoint.lat !== "number" || typeof state.homePoint.lng !== "number")) {
    state.homePoint = null;
  }
  state.poiAltitude = Number(state.poiAltitude) || 35;
  state.poiLabel = state.poiLabel || "建筑中心";
  if (state.poi && (typeof state.poi.lat !== "number" || typeof state.poi.lng !== "number")) {
    state.poi = null;
  }
}

function pushHistorySnapshot(snapshot) {
  if (applyingHistory) {
    return;
  }

  if (historyPointer >= 0 && historyStack[historyPointer] === snapshot) {
    return;
  }

  if (historyPointer < historyStack.length - 1) {
    historyStack = historyStack.slice(0, historyPointer + 1);
  }

  historyStack.push(snapshot);
  if (historyStack.length > 80) {
    historyStack.shift();
  }
  historyPointer = historyStack.length - 1;
}

function renderHistoryButtons() {
  const canUndo = historyPointer > 0;
  const canRedo = historyPointer >= 0 && historyPointer < historyStack.length - 1;
  elements.undoAction.disabled = !canUndo;
  elements.redoAction.disabled = !canRedo;
}

function persistState(skipHistory = false) {
  const snapshot = serializedStateSnapshot();
  window.localStorage.setItem(STORAGE_KEY, snapshot);
  if (!skipHistory) {
    pushHistorySnapshot(snapshot);
  }
  renderHistoryButtons();
  elements.saveStatus.textContent = `已保存 ${new Date().toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })}`;
}

function loadPersistedState() {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return false;
  }

  try {
    const parsed = JSON.parse(raw);
    Object.assign(state, parsed);
    ensureStateShape();
    return true;
  } catch (error) {
    console.warn("无法读取本地保存任务，已改用默认示例。", error);
    return false;
  }
}

function applySnapshotToState(snapshot) {
  applyingHistory = true;
  try {
    Object.assign(state, JSON.parse(snapshot));
    ensureStateShape();
    applyFormState();
    syncStateFromForm();
    setBasemap(state.basemap, { persist: false });
    persistState(true);
    render();
  } finally {
    applyingHistory = false;
    renderHistoryButtons();
  }
}

function undoHistory() {
  if (historyPointer <= 0) {
    return;
  }
  historyPointer -= 1;
  applySnapshotToState(historyStack[historyPointer]);
}

function redoHistory() {
  if (historyPointer < 0 || historyPointer >= historyStack.length - 1) {
    return;
  }
  historyPointer += 1;
  applySnapshotToState(historyStack[historyPointer]);
}

function syncStateFromForm() {
  state.missionName = elements.missionName.value.trim() || "未命名任务";
  state.basemap = elements.basemapSelect.value;
  state.batteryProfile = elements.batteryProfile.value;
  state.standardFlightMinutes = Number(elements.standardFlightMinutes.value) || 27;
  state.plusFlightMinutes = Number(elements.plusFlightMinutes.value) || 42;
  state.safeWindowRatio = clamp(Number(elements.safeWindowRatio.value) || 75, 40, 95);
  state.defaultAltitude = Number(elements.defaultAltitude.value) || 62;
  state.defaultSpeed = Number(elements.defaultSpeed.value) || 7.9;
  state.defaultGimbalPitch = Number(elements.defaultGimbalPitch.value) || -69;
  state.flyToWaylineMode = elements.flyToWaylineMode.value;
  state.exitOnRcLost = elements.exitOnRcLost.value;
  state.executeRcLostAction = elements.executeRcLostAction.value;
  state.takeoffSecurityHeight = Math.max(
    Number(elements.takeoffSecurityHeight.value) || defaultTakeoffSecurityHeight(),
    2,
  );
  state.globalTransitionSpeed = Math.max(Number(elements.globalTransitionSpeed.value) || state.defaultSpeed, 1);
  state.headingPathMode = elements.headingPathMode.value;
  state.useStraightLine = elements.useStraightLine.checked;
  state.routeAngle = normalizeAngle(Number(elements.routeAngle.value) || 0);
  state.completionAction = elements.completionAction.value;
  state.cameraModel = elements.cameraModel.value.trim() || "Mini 5 Pro 主广角";
  state.photoMode = elements.photoMode.value;
  state.intervalSeconds = Number(elements.intervalSeconds.value) || 4;
  state.intervalDistance = Number(elements.intervalDistance.value) || 7.85;
  state.burstCount = Math.max(Number(elements.burstCount.value) || 1, 1);
  state.imageQuality = elements.imageQuality.value;
  state.forwardOverlap = clamp(Number(elements.forwardOverlap.value) || 80, 40, 95);
  state.sideOverlap = clamp(Number(elements.sideOverlap.value) || 80, 40, 95);
  state.maxWaypointsPerMission = Math.max(Number(elements.maxWaypoints.value) || 500, 10);
  state.minWaypointsPerMission = Math.max(Number(elements.minWaypoints.value) || 20, 2);
  state.crosshatchEnabled = elements.crosshatchEnabled.checked;
  state.hideVertices = elements.hideVertices.checked;
  state.fiveWayMode = elements.fiveWayMode.checked;
  state.surveyPattern = elements.surveyPattern.value;
  state.circleRadius = Number(elements.circleRadius.value) || 120;
  state.buildingHeight = Number(elements.buildingHeight.value) || 55;
  state.buildingDensity = Number(elements.buildingDensity.value) || 4;
  state.buildingStandoff = Number(elements.buildingStandoff.value) || 35;
  state.corridorWidth = Number(elements.corridorWidth.value) || 80;
  state.poiAltitude = Number(elements.poiAltitude.value) || 35;
  state.poiLabel = elements.poiLabel.value.trim() || "建筑中心";
  if (state.region.type === "circle") {
    state.region.radius = state.circleRadius;
  }
}

function applyFormState() {
  elements.missionName.value = state.missionName;
  elements.basemapSelect.value = state.basemap;
  elements.batteryProfile.value = state.batteryProfile;
  elements.standardFlightMinutes.value = String(state.standardFlightMinutes);
  elements.plusFlightMinutes.value = String(state.plusFlightMinutes);
  elements.safeWindowRatio.value = String(state.safeWindowRatio);
  elements.defaultAltitude.value = String(state.defaultAltitude);
  elements.defaultSpeed.value = String(state.defaultSpeed);
  elements.defaultGimbalPitch.value = String(state.defaultGimbalPitch);
  elements.flyToWaylineMode.value = state.flyToWaylineMode;
  elements.exitOnRcLost.value = state.exitOnRcLost;
  elements.executeRcLostAction.value = state.executeRcLostAction;
  elements.takeoffSecurityHeight.value = String(
    Math.max(Number(state.takeoffSecurityHeight) || defaultTakeoffSecurityHeight(), 2),
  );
  elements.globalTransitionSpeed.value = String(state.globalTransitionSpeed ?? state.defaultSpeed);
  elements.headingPathMode.value = state.headingPathMode;
  elements.useStraightLine.checked = Boolean(state.useStraightLine);
  elements.routeAngle.value = String(state.routeAngle);
  elements.completionAction.value = state.completionAction;
  elements.cameraModel.value = state.cameraModel;
  elements.photoMode.value = state.photoMode;
  elements.intervalSeconds.value = String(state.intervalSeconds);
  elements.intervalDistance.value = String(state.intervalDistance);
  elements.burstCount.value = String(state.burstCount);
  elements.imageQuality.value = state.imageQuality;
  elements.forwardOverlap.value = String(state.forwardOverlap);
  elements.sideOverlap.value = String(state.sideOverlap);
  elements.maxWaypoints.value = String(state.maxWaypointsPerMission);
  elements.minWaypoints.value = String(state.minWaypointsPerMission);
  elements.crosshatchEnabled.checked = Boolean(state.crosshatchEnabled);
  elements.hideVertices.checked = Boolean(state.hideVertices);
  elements.fiveWayMode.checked = Boolean(state.fiveWayMode);
  elements.surveyPattern.value = state.surveyPattern || "snake";
  elements.circleRadius.value = String(state.circleRadius);
  elements.buildingHeight.value = String(state.buildingHeight);
  elements.buildingDensity.value = String(state.buildingDensity);
  elements.buildingStandoff.value = String(state.buildingStandoff);
  elements.corridorWidth.value = String(state.corridorWidth ?? 80);
  elements.poiAltitude.value = String(state.poiAltitude ?? 35);
  elements.poiLabel.value = state.poiLabel ?? "建筑中心";
  elements.locationStatus.textContent = state.locationLabel;
  elements.homeStatus.textContent = state.homePoint
    ? `${state.homePoint.lat.toFixed(4)}, ${state.homePoint.lng.toFixed(4)}`
    : "未设置";
  elements.poiStatus.textContent = state.poi
    ? `${state.poiLabel || "目标"} ${state.poi.lat.toFixed(4)}, ${state.poi.lng.toFixed(4)}`
    : "未设置";
  refreshGlobalCameraUi();
}

function renderAircraftSummary() {
  return `${state.aircraftName} / ${state.batteryProfile === "plus" ? "长续航" : "短续航"} / 安全窗口 ${formatNumber(getUsableWindowMinutes(), 1)} min`;
}

function missionStatsData() {
  const coverage = calculateCoverageMetrics();
  const duration = estimateDurationMinutes();
  const photoCount = estimatePhotoCount();
  const transition = homeTransitionMetricsForWaypoints(state.waypoints);
  const stats = [
    ["航点数", `${state.waypoints.length}`],
    ["主航线数", `${state.lastGeneration.mainLineCount || 0}`],
    ["航线长度", formatDistance(totalDistanceMeters())],
    ["区域面积", formatArea(state.lastGeneration.areaMeters2 || currentRegionMetrics().areaMeters2)],
    ["预计飞行时间", formatDuration(duration)],
    ["拍照数量", `${photoCount}`],
    ["所需电池数", `${computeSegmentCount() ? Math.max(Math.ceil(duration / Math.max(getUsableWindowMinutes(), 1)), 1) : 0}`],
    ["预计文件大小", formatStorage(estimateStorageMb())],
    ["拍照间距 F / S", `${formatNumber(coverage.forwardSpacing, 2)}M / ${formatNumber(coverage.sideSpacing, 2)}M`],
    ["GSD", `${formatNumber(coverage.gsdCm, 2)} cm/pixel`],
  ];
  if (transition.totalDistanceMeters > 0) {
    stats.splice(3, 0, ["起降补航", formatDistance(transition.totalDistanceMeters)]);
  }
  return stats;
}

function renderStats() {
  elements.missionStats.innerHTML = missionStatsData()
    .map(
      ([label, value]) => `
        <div class="stat-card">
          <span class="stat-label">${label}</span>
          <span class="stat-value">${value}</span>
        </div>
      `,
    )
    .join("");
}

function regionStyle() {
  return {
    color: "rgba(255, 255, 255, 0.96)",
    weight: 4,
    fillColor: "#56708f",
    fillOpacity: 0.12,
  };
}

function renderRegion() {
  regionLayer.clearLayers();
  regionInsetLayer.clearLayers();
  regionVertexLayer.clearLayers();
  regionEditLayer.clearLayers();

  if (state.region.type === "polygon" && state.region.points.length > 0) {
    const points = state.region.points;
    const latLngs = points.map((point) => [point.lat, point.lng]);
    const isClosed = points.length >= 3 && state.drawMode !== "polygon";
    const segmentCount = isClosed ? points.length : Math.max(points.length - 1, 0);

    if (isClosed) {
      L.polygon(latLngs, regionStyle()).addTo(regionLayer);
      const orientation = polygonOrientation(points);
      for (let index = 0; index < points.length; index += 1) {
        const current = points[index];
        const next = points[(index + 1) % points.length];
        const insetSegment = inwardOffsetSegment(current, next, orientation, 3.2);
        L.polyline(
          insetSegment.map((point) => [point.lat, point.lng]),
          {
            color: "rgba(255, 255, 255, 0.98)",
            weight: 2,
            dashArray: "6 6",
            lineCap: "round",
            lineJoin: "round",
            interactive: false,
          },
        ).addTo(regionInsetLayer);
      }
    } else {
      L.polyline(latLngs, regionStyle()).addTo(regionLayer);
    }

    const placedInsertPoints = [];
    for (let index = 0; index < segmentCount; index += 1) {
      const current = points[index];
      const next = points[(index + 1) % points.length];
      const midpoint = segmentMidpoint(current, next);
      const edge = L.polyline(
        [
          [current.lat, current.lng],
          [next.lat, next.lng],
        ],
        {
          color: "rgba(255, 255, 255, 0.001)",
          weight: 18,
          opacity: 0.001,
        },
      ).addTo(regionEditLayer);
      edge.on("click", (event) => {
        if (event.originalEvent) {
          L.DomEvent.stop(event.originalEvent);
        }
        insertPolygonPoint(index, event.latlng);
      });

      const segmentLength = haversineMeters(current, next);
      const midpointTooCloseToVertex = points.some((point) => layerPointDistance(point, midpoint) < 16);
      const midpointTooCloseToAnotherInsert = placedInsertPoints.some((point) => layerPointDistance(point, midpoint) < 18);
      if (
        segmentLength >= 12 &&
        layerPointDistance(current, next) >= 24 &&
        !midpointTooCloseToVertex &&
        !midpointTooCloseToAnotherInsert
      ) {
        const insertMarker = L.marker([midpoint.lat, midpoint.lng], {
          icon: makeRegionInsertIcon(),
          keyboard: false,
          zIndexOffset: 1200,
        }).addTo(regionEditLayer);
        insertMarker.on("click", (event) => {
          if (event.originalEvent) {
            L.DomEvent.stop(event.originalEvent);
          }
          insertPolygonPoint(index, midpoint);
        });
        placedInsertPoints.push(midpoint);
      }
    }

    points.forEach((point, index) => {
      const marker = L.marker([point.lat, point.lng], {
        draggable: true,
        keyboard: false,
        zIndexOffset: 1400,
        icon: L.divIcon({
          className: "region-vertex-marker",
          html: `<div class="region-vertex-pin">${index + 1}</div>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        }),
      });

      marker.on("dragend", () => {
        const next = marker.getLatLng();
        state.region.points[index] = roundLatLng(next);
        const metrics = currentRegionMetrics();
        state.lastGeneration.areaMeters2 = metrics.areaMeters2;
        state.lastGeneration.perimeterMeters = metrics.perimeterMeters;
        persistState();
        render();
      });

      marker.on("contextmenu", () => {
        if (window.confirm(`删除顶点 ${index + 1} 吗？`)) {
          removePolygonPoint(index);
        }
      });

      regionVertexLayer.addLayer(marker);
    });
  }

  if (state.region.type === "circle" && state.region.center) {
    L.circle([state.region.center.lat, state.region.center.lng], {
      radius: state.region.radius,
      ...regionStyle(),
    }).addTo(regionLayer);
  }

  syncDrawStatusFromState();
  updateRegionMeasurement();
  renderPolygonPreview();
  renderMapCursor();
}

function makeWaypoint(point, overrides = {}) {
  return {
    id: uid(),
    lat: Number(point.lat.toFixed(6)),
    lng: Number(point.lng.toFixed(6)),
    altitude: Number(overrides.altitude ?? state.defaultAltitude),
    speed: Number(overrides.speed ?? state.defaultSpeed),
    heading: Number(overrides.heading ?? state.routeAngle),
    gimbalPitch: Number(overrides.gimbalPitch ?? state.defaultGimbalPitch),
    actionType: overrides.actionType ?? "capture",
    photoMode: overrides.photoMode ?? "inherit",
    photoInterval: Number(overrides.photoInterval ?? defaultPhotoIntervalForMode(state.photoMode)),
    photoQuality: overrides.photoQuality ?? "inherit",
    color: overrides.color ?? "#1c867e",
    action: overrides.action ?? "拍照",
  };
}

function segmentDistanceForIndex(index, offset) {
  const neighborIndex = index + offset;
  if (index < 0 || neighborIndex < 0 || index >= state.waypoints.length || neighborIndex >= state.waypoints.length) {
    return 0;
  }
  return haversineMeters(state.waypoints[index], state.waypoints[neighborIndex]);
}

function getSelectedWaypoint() {
  return state.waypoints.find((waypoint) => waypoint.id === state.selectedWaypointId) || null;
}

function updateWaypointEditor() {
  const selected = getSelectedWaypoint();
  const selectedIndex = state.waypoints.findIndex((waypoint) => waypoint.id === state.selectedWaypointId);
  const hasSelection = Boolean(selected);
  elements.waypointEditor.classList.toggle("disabled", !hasSelection);
  elements.selectedWaypointLabel.textContent = hasSelection ? `航点 #${selectedIndex + 1}` : "未选中";
  if (elements.openWaypointMenu) {
    elements.openWaypointMenu.disabled = !hasSelection;
  }
  if (elements.waypointMenuTitle) {
    elements.waypointMenuTitle.textContent = hasSelection ? `航点 #${selectedIndex + 1}` : "航点菜单";
  }

  if (!selected) {
    elements.wpPrevDistance.textContent = "0 m";
    elements.wpNextDistance.textContent = "0 m";
    [
      elements.wpLat,
      elements.wpLng,
      elements.wpAltitude,
      elements.wpSpeed,
      elements.wpHeading,
      elements.wpGimbal,
      elements.wpPhotoInterval,
      elements.wpAction,
    ].forEach((input) => {
      input.value = "";
    });
    elements.wpActionType.value = "capture";
    elements.wpPhotoMode.value = "inherit";
    elements.wpPhotoQuality.value = "inherit";
    refreshWaypointCameraUi();
    closeWaypointContextMenu();
    return;
  }

  elements.wpPrevDistance.textContent = formatDistance(segmentDistanceForIndex(selectedIndex, -1));
  elements.wpNextDistance.textContent = formatDistance(segmentDistanceForIndex(selectedIndex, 1));
  elements.wpLat.value = selected.lat.toFixed(6);
  elements.wpLng.value = selected.lng.toFixed(6);
  elements.wpAltitude.value = String(selected.altitude);
  elements.wpSpeed.value = String(selected.speed);
  elements.wpHeading.value = String(selected.heading);
  elements.wpGimbal.value = String(selected.gimbalPitch);
  elements.wpActionType.value = selected.actionType || "capture";
  elements.wpPhotoMode.value = selected.photoMode || "inherit";
  elements.wpPhotoInterval.value = String(selected.photoInterval ?? state.intervalSeconds);
  elements.wpPhotoQuality.value = selected.photoQuality || "inherit";
  elements.wpAction.value = selected.action || "";
  refreshWaypointCameraUi();
}

function clampMenuPosition(x, y) {
  const menu = elements.waypointMenu;
  if (!menu) {
    return { x, y };
  }

  const width = menu.offsetWidth || 420;
  const height = menu.offsetHeight || 480;
  const margin = 16;
  return {
    x: clamp(x, margin, Math.max(window.innerWidth - width - margin, margin)),
    y: clamp(y, margin, Math.max(window.innerHeight - height - margin, margin)),
  };
}

function renderWaypointContextMenu() {
  if (!elements.waypointMenu) {
    return;
  }

  const shouldShow = waypointMenuState.open && Boolean(getSelectedWaypoint());
  elements.waypointMenu.classList.toggle("hidden", !shouldShow);
  if (!shouldShow) {
    return;
  }

  const position = clampMenuPosition(waypointMenuState.x, waypointMenuState.y);
  elements.waypointMenu.style.left = `${position.x}px`;
  elements.waypointMenu.style.top = `${position.y}px`;
}

function openWaypointContextMenu(waypointId, event) {
  state.selectedWaypointId = waypointId;
  waypointMenuState = {
    open: true,
    x: event?.clientX ?? Math.max(window.innerWidth * 0.5 - 210, 24),
    y: event?.clientY ?? Math.max(window.innerHeight * 0.16, 24),
  };
  persistState(true);
  render();
}

function openWaypointContextMenuForSelection() {
  const selected = getSelectedWaypoint();
  if (!selected) {
    return;
  }
  openWaypointContextMenu(selected.id, null);
}

function closeWaypointContextMenu() {
  waypointMenuState.open = false;
  renderWaypointContextMenu();
}

function makeWaypointIcon(index, active) {
  return L.divIcon({
    className: "",
    html: `<div class="waypoint-pin ${active ? "active" : ""}">${index + 1}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
}

function makeRegionInsertIcon() {
  return L.divIcon({
    className: "region-insert-marker",
    html: `<div class="region-insert-pin">+</div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

function makeMapCursorIcon(snapped = false) {
  return L.divIcon({
    className: "map-cursor-marker",
    html: `<div class="map-cursor-dot ${snapped ? "snapped" : ""}"></div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  });
}

function segmentMidpoint(pointA, pointB) {
  return {
    lat: (pointA.lat + pointB.lat) / 2,
    lng: (pointA.lng + pointB.lng) / 2,
  };
}

function makeRouteArrowIcon(angle) {
  return L.divIcon({
    className: "route-direction-marker",
    html: `
      <div class="route-arrow" style="transform: rotate(${angle}deg);">
        <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
          <path d="M8.4 1.6 L3.8 6 L8.4 10.4" />
        </svg>
      </div>`,
    iconSize: [12, 12],
    iconAnchor: [6, 6],
  });
}

function renderRouteDirections() {
  routeDirectionLayer.clearLayers();
  if (suspendHeavyMapOverlays) {
    return;
  }
  const totalRouteLength = totalDistanceMeters();
  const arrowSpacing = totalRouteLength > 0 ? Math.max(totalRouteLength / ROUTE_ARROW_LIMIT, 15) : 15;
  for (let index = 1; index < state.waypoints.length; index += 1) {
    const previous = state.waypoints[index - 1];
    const current = state.waypoints[index];
    if (haversineMeters(previous, current) < 3) {
      continue;
    }

    const angle = segmentScreenAngle(previous, current) + 180;
    const segmentLength = haversineMeters(previous, current);
    if (segmentLength < arrowSpacing) {
      continue;
    }

    const arrowDistances = [];
    for (let distance = arrowSpacing; distance <= segmentLength; distance += arrowSpacing) {
      arrowDistances.push(distance);
    }
    if (arrowDistances.length) {
      const lastIndex = arrowDistances.length - 1;
      if (segmentLength - arrowDistances[lastIndex] < 6) {
        arrowDistances[lastIndex] = Math.max(segmentLength - 7.5, 7.5);
      }
    }

    arrowDistances.forEach((distance) => {
      const ratio = clamp(distance / segmentLength, 0.06, 0.94);
      const point = {
        lat: previous.lat + (current.lat - previous.lat) * ratio,
        lng: previous.lng + (current.lng - previous.lng) * ratio,
      };
      L.marker([point.lat, point.lng], {
        icon: makeRouteArrowIcon(angle),
        interactive: false,
        keyboard: false,
        zIndexOffset: -50,
      }).addTo(routeDirectionLayer);
    });
  }
}

function renderMapCursor() {
  map.getContainer().classList.remove("custom-cursor-active");
  mapCursorElement.classList.add("hidden");
}

function renderPolygonPreview() {
  drawPreviewLayer.clearLayers();
  if (state.drawMode !== "polygon" || !mapPointerState.visible || !mapPointerState.latlng) {
    return;
  }

  if (!state.region.points.length) {
    return;
  }

  const closureTarget = polygonClosureTarget(mapPointerState.latlng);
  const previewPoint = closureTarget || roundLatLng(mapPointerState.latlng);
  const lastPoint = state.region.points[state.region.points.length - 1];

  L.polyline(
    [
      [lastPoint.lat, lastPoint.lng],
      [previewPoint.lat, previewPoint.lng],
    ],
    {
      color: "rgba(233, 247, 255, 0.98)",
      weight: 3,
      dashArray: closureTarget ? "4 4" : "8 6",
      lineCap: "round",
      lineJoin: "round",
      interactive: false,
    },
  ).addTo(drawPreviewLayer);

  if (state.region.points.length >= 2) {
    const firstPoint = state.region.points[0];
    L.polyline(
      [
        [previewPoint.lat, previewPoint.lng],
        [firstPoint.lat, firstPoint.lng],
      ],
      {
        color: closureTarget ? "rgba(255, 255, 255, 0.96)" : "rgba(255, 255, 255, 0.42)",
        weight: closureTarget ? 2.4 : 1.6,
        dashArray: "3 5",
        lineCap: "round",
        lineJoin: "round",
        interactive: false,
      },
    ).addTo(drawPreviewLayer);
  }
}

function renderWaypoints() {
  waypointLayer.clearLayers();
  const latLngs = state.waypoints.map((waypoint) => [waypoint.lat, waypoint.lng]);
  routeHaloLine.setLatLngs(latLngs);
  routeLine.setLatLngs(latLngs);
  renderRouteDirections();
  if (suspendHeavyMapOverlays) {
    updateWaypointEditor();
    return;
  }

  const heavyMode = state.waypoints.length > FAST_WAYPOINT_RENDER_THRESHOLD;

  state.waypoints.forEach((waypoint, index) => {
    const isSelected = waypoint.id === state.selectedWaypointId;
    if (state.hideVertices && !isSelected) {
      return;
    }

    const marker = heavyMode && !isSelected
      ? L.circleMarker([waypoint.lat, waypoint.lng], {
          radius: 5,
          color: waypoint.color || "#1c867e",
          fillColor: waypoint.color || "#1c867e",
          fillOpacity: 0.9,
          weight: 1.8,
        })
      : L.marker([waypoint.lat, waypoint.lng], {
          draggable: true,
          icon: makeWaypointIcon(index, isSelected),
          keyboard: false,
        });

    marker.on("click", () => {
      state.selectedWaypointId = waypoint.id;
      waypointMenuState.open = false;
      render();
    });

    marker.on("contextmenu", (event) => {
      event.originalEvent?.preventDefault();
      event.originalEvent?.stopPropagation();
      openWaypointContextMenu(waypoint.id, event.originalEvent);
    });

    if (!(heavyMode && !isSelected)) {
      marker.on("dragend", (event) => {
        const next = event.target.getLatLng();
        waypoint.lat = Number(next.lat.toFixed(6));
        waypoint.lng = Number(next.lng.toFixed(6));
        waypoint.heading =
          index < state.waypoints.length - 1
            ? bearingDegrees(waypoint, state.waypoints[index + 1])
            : waypoint.heading;
        persistState();
        render();
      });
    }

    if (!heavyMode || isSelected) {
      const previousDistance = index > 0 ? formatDistance(haversineMeters(state.waypoints[index - 1], waypoint)) : "起点";
      marker.bindTooltip(
        `#${index + 1}<br>高度 ${waypoint.altitude} m<br>速度 ${waypoint.speed} m/s<br>上一段 ${previousDistance}`,
        { direction: "top" },
      );
    }

    waypointLayer.addLayer(marker);
  });

  updateWaypointEditor();
}

function render() {
  renderAircraftSummary();
  renderRegion();
  renderMeasure();
  renderHomePoint();
  renderPoi();
  renderWaypoints();
  renderStats();
  renderMissionQuality();
  renderSegmentPreview();
  renderMissionLibrary();
  renderHistoryButtons();
  renderWaypointContextMenu();
}

function currentMissionSummary() {
  const transition = homeTransitionMetricsForWaypoints(state.waypoints);
  return {
    waypointCount: state.waypoints.length,
    mainLineCount: state.lastGeneration.mainLineCount || 0,
    generator: state.lastGeneration.generator || "manual",
    durationMinutes: estimateDurationMinutes(),
    transitionDistanceMeters: transition.totalDistanceMeters,
    photoCount: estimatePhotoCount(),
    storageMb: estimateStorageMb(),
    usableWindowMinutes: getUsableWindowMinutes(),
  };
}

function missionQualityItems() {
  if (!state.waypoints.length) {
    return [
      {
        level: "info",
        title: "等待航线",
        body: "先手动布点，或者先画区域再生成航测 / 环绕航线，质检结果会自动刷新。",
      },
    ];
  }

  const items = [];
  const segments = splitMissions();
  const usableWindow = Math.max(getUsableWindowMinutes(), 1);
  const durationMinutes = estimateDurationMinutes();
  const coverage = calculateCoverageMetrics();
  const intervalSpacing =
    state.photoMode === "distance"
      ? Number(state.intervalDistance)
      : state.photoMode === "time"
        ? Math.max(Number(state.defaultSpeed) || 0.5, 0.5) * Math.max(Number(state.intervalSeconds) || 0.1, 0.1)
        : null;

  items.push({
    level: segments.length > 1 ? "info" : "good",
    title: segments.length > 1 ? `任务将切分为 ${segments.length} 个架次` : "当前任务可单架次执行",
    body:
      segments.length > 1
        ? `当前按照航点上限和单电池安全窗口切成 ${segments.length} 段，导出裁分任务时会保留这些结果。`
        : `按当前参数估算，总时长 ${formatDuration(durationMinutes)}，在单电池安全窗口 ${formatDuration(usableWindow)} 内。`,
  });

  if (segments.some((segment) => segment.summary.status === "danger")) {
    items.push({
      level: "danger",
      title: "存在超出安全窗口的架次",
      body: "至少有一个架次的预计飞行时间超过当前单电池安全窗口，建议降低单架次航点数、减小区域，或提高安全余量后重新生成。",
    });
  } else if (segments.some((segment) => segment.summary.status === "warn")) {
    items.push({
      level: "warn",
      title: "部分架次接近电池上限",
      body: "至少有一个架次已经接近单电池安全窗口，现场应特别关注风速、返航高度和剩余电量。",
    });
  }

  if (intervalSpacing && intervalSpacing > coverage.forwardSpacing * 1.1) {
    items.push({
      level: "warn",
      title: "拍照间距可能偏大",
      body: `当前等效拍照间距约 ${formatNumber(intervalSpacing, 2)} m，已经大于推荐前向间距 ${formatNumber(coverage.forwardSpacing, 2)} m，可能影响重叠率和建模质量。`,
    });
  } else if (intervalSpacing && intervalSpacing > 0) {
    items.push({
      level: "good",
      title: "拍照间距与重叠率基本匹配",
      body: `当前等效拍照间距约 ${formatNumber(intervalSpacing, 2)} m，推荐前向间距约 ${formatNumber(coverage.forwardSpacing, 2)} m。`,
    });
  }

  if (state.takeoffSecurityHeight < 15) {
    items.push({
      level: "warn",
      title: "起飞安全高度偏低",
      body: "当前起飞安全高度低于 15 米，复杂环境下可能不够保守，建议结合周边建筑、树木和电线复核。",
    });
  }

  if (estimateStorageMb() > 4096) {
    items.push({
      level: "warn",
      title: "预计素材体积较大",
      body: `当前任务预计会产生约 ${formatStorage(estimateStorageMb())} 的照片素材，建议提前检查存储卡余量并规划后处理链路。`,
    });
  }

  if (state.completionAction === "return_home" && !state.homePoint) {
    items.push({
      level: "warn",
      title: "返航动作已开启，但还没设置起飞点",
      body: "当前任务选择了返航，但还没有 Home Point，时间预算里不会包含真实返航路线，建议先在地图上设置起飞点。",
    });
  } else if (state.homePoint) {
    const transition = homeTransitionMetricsForWaypoints(state.waypoints);
    items.push({
      level: transition.totalMinutes > 4 ? "info" : "good",
      title: "已纳入起降补航预算",
      body: `当前 Home Point 已生效，起飞与返航补航约 ${formatDistance(transition.totalDistanceMeters)}，额外时长约 ${formatDuration(transition.totalMinutes)}。`,
    });
  }

  if (state.poi) {
    items.push({
      level: "info",
      title: "已启用 POI 目标中心",
      body: `当前目标为 ${state.poiLabel || "POI"}，位置 ${state.poi.lat.toFixed(4)}, ${state.poi.lng.toFixed(4)}，可用于建筑环绕和整条航线朝向锁定。`,
    });
  }

  if (!currentRegionBoundary().length && state.lastGeneration.generator === "manual") {
    items.push({
      level: "info",
      title: "当前是手动航线",
      body: "这条任务主要依靠手动布点，系统不会自动校验区域覆盖完整性，适合巡检和定点拍摄。",
    });
  } else if (state.lastGeneration.generator === "corridor") {
    items.push({
      level: "info",
      title: "当前是走廊航线",
      body: `中心线长度约 ${formatDistance(measurementTotalDistance())}，走廊宽度 ${formatNumber(state.corridorWidth, 0)} m，更适合道路、河道和管线类目标。`,
    });
  }

  return items;
}

function renderMissionQuality() {
  const items = missionQualityItems();
  elements.qualityChecks.innerHTML = items
    .map(
      (item) => `
        <article class="quality-card ${item.level}">
          <h3>${xmlEscape(item.title)}</h3>
          <p>${xmlEscape(item.body)}</p>
        </article>
      `,
    )
    .join("");
}

function renderSegmentPreview() {
  const segments = splitMissions();
  if (!segments.length) {
    elements.segmentPreview.innerHTML = "";
    return;
  }

  elements.segmentPreview.innerHTML = segments
    .map((segment) => {
      const summary = segment.summary || summarizeSegment(segment.waypoints, segment.segmentIndex);
      return `
        <article class="segment-card ${summary.status}">
          <div class="segment-card-head">
            <div>
              <h3>架次 P${segment.segmentIndex}</h3>
              <p>${xmlEscape(summary.statusLabel)}</p>
            </div>
            <span class="library-pill">${summary.waypointCount} 航点</span>
          </div>
          <div class="segment-meta">
            <span class="library-pill">${formatDistance(summary.distanceMeters)}</span>
            ${summary.transitionDistanceMeters > 0 ? `<span class="library-pill">补航 ${formatDistance(summary.transitionDistanceMeters)}</span>` : ""}
            <span class="library-pill">${formatDuration(summary.durationMinutes)}</span>
            <span class="library-pill">${summary.photoCount} 张照片</span>
            <span class="library-pill">${formatStorage(summary.storageMb)}</span>
          </div>
        </article>
      `;
    })
    .join("");
}

function loadMissionLibrary() {
  const raw = window.localStorage.getItem(LIBRARY_STORAGE_KEY);
  if (!raw) {
    missionLibrary = [];
    return;
  }

  try {
    const parsed = JSON.parse(raw);
    missionLibrary = Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.warn("任务库读取失败，已重置为空。", error);
    missionLibrary = [];
  }
}

function persistMissionLibrary() {
  window.localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(missionLibrary));
}

function saveCurrentMissionToLibrary() {
  syncStateFromForm();
  persistState();
  const now = new Date().toISOString();
  missionLibrary = [
    {
      id: uid(),
      missionName: state.missionName,
      createdAt: now,
      updatedAt: now,
      snapshot: serializeState(),
      summary: currentMissionSummary(),
    },
    ...missionLibrary,
  ].slice(0, 24);
  persistMissionLibrary();
  renderMissionLibrary();
}

function renderMissionLibrary() {
  if (!elements.missionLibrary) {
    return;
  }

  if (!missionLibrary.length) {
    elements.missionLibrary.innerHTML = `
      <div class="library-empty">
        任务库还是空的。你可以先把当前区域规划或航线版本保存下来，后面一键切回继续细调。
      </div>
    `;
    return;
  }

  const entries = [...missionLibrary].sort(
    (left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
  );

  elements.missionLibrary.innerHTML = entries
    .map((entry) => {
      const summary = entry.summary || {};
      return `
        <article class="library-card" data-mission-id="${entry.id}">
          <div class="library-card-head">
            <div>
              <h3>${xmlEscape(entry.missionName || "未命名任务")}</h3>
              <p>保存于 ${formatDateTime(entry.updatedAt || entry.createdAt)}</p>
            </div>
            <span class="library-pill">${xmlEscape(entry.snapshot?.batteryProfile === "plus" ? "长续航" : "短续航")}</span>
          </div>
          <div class="library-meta">
            <span class="library-pill">${summary.waypointCount || 0} 航点</span>
            <span class="library-pill">${summary.mainLineCount || 0} 主航线</span>
            <span class="library-pill">${formatDuration(summary.durationMinutes || 0)}</span>
            <span class="library-pill">${summary.photoCount || 0} 张照片</span>
          </div>
          <div class="library-pills">
            <span class="library-pill">${xmlEscape(summary.generator || "manual")}</span>
            <span class="library-pill">${formatStorage(summary.storageMb || 0)}</span>
            <span class="library-pill">单电池窗口 ${formatNumber(summary.usableWindowMinutes || 0, 1)} min</span>
          </div>
          <div class="library-actions">
            <button class="ghost-btn" type="button" data-action="load">载入</button>
            <button class="ghost-btn" type="button" data-action="export">导出 JSON</button>
            <button class="danger-btn" type="button" data-action="delete">删除</button>
          </div>
        </article>
      `;
    })
    .join("");
}

function loadMissionFromLibrary(id) {
  const entry = missionLibrary.find((mission) => mission.id === id);
  if (!entry) {
    return;
  }
  Object.assign(state, JSON.parse(JSON.stringify(entry.snapshot)));
  ensureStateShape();
  applyFormState();
  syncStateFromForm();
  setBasemap(state.basemap);
  persistState();
  render();
  fitToTask();
}

function exportMissionFromLibrary(id) {
  const entry = missionLibrary.find((mission) => mission.id === id);
  if (!entry) {
    return;
  }
  downloadFile(
    `${entry.missionName || "任务"}-library.json`,
    JSON.stringify(
      {
        libraryMeta: {
          id: entry.id,
          createdAt: entry.createdAt,
          updatedAt: entry.updatedAt,
        },
        state: entry.snapshot,
        summary: entry.summary,
      },
      null,
      2,
    ),
    "application/json",
  );
}

function deleteMissionFromLibrary(id) {
  const entry = missionLibrary.find((mission) => mission.id === id);
  if (!entry) {
    return;
  }
  if (!window.confirm(`确认删除任务库里的“${entry.missionName}”吗？`)) {
    return;
  }
  missionLibrary = missionLibrary.filter((mission) => mission.id !== id);
  persistMissionLibrary();
  renderMissionLibrary();
}

function fitToTask() {
  if (state.waypoints.length) {
    const points = state.waypoints.map((waypoint) => [waypoint.lat, waypoint.lng]);
    if (state.homePoint) {
      points.push([state.homePoint.lat, state.homePoint.lng]);
    }
    if (state.poi) {
      points.push([state.poi.lat, state.poi.lng]);
    }
    const bounds = L.latLngBounds(points);
    map.fitBounds(bounds.pad(0.25));
    return;
  }

  const regionBoundary = currentRegionBoundary();
  if (regionBoundary.length) {
    const points = regionBoundary.map((point) => [point.lat, point.lng]);
    if (state.homePoint) {
      points.push([state.homePoint.lat, state.homePoint.lng]);
    }
    if (state.poi) {
      points.push([state.poi.lat, state.poi.lng]);
    }
    const bounds = L.latLngBounds(points);
    map.fitBounds(bounds.pad(0.25));
    return;
  }

  if (state.homePoint || state.poi) {
    const points = [];
    if (state.homePoint) {
      points.push([state.homePoint.lat, state.homePoint.lng]);
    }
    if (state.poi) {
      points.push([state.poi.lat, state.poi.lng]);
    }
    if (points.length) {
      map.fitBounds(L.latLngBounds(points).pad(0.35));
    }
  }
}

function centerOnLatestWaypoint() {
  const latest = state.waypoints[state.waypoints.length - 1];
  if (!latest) {
    map.setView([DEFAULT_CENTER.lat, DEFAULT_CENTER.lng], DEFAULT_ZOOM);
    return;
  }
  map.setView([latest.lat, latest.lng], 15);
}

function clearRegionWithoutConfirm() {
  state.region = {
    type: null,
    points: [],
    center: null,
    radius: state.circleRadius,
  };
  state.drawMode = null;
  drawStatusText("未绘制区域");
  state.lastGeneration.areaMeters2 = 0;
  state.lastGeneration.perimeterMeters = 0;
  persistState();
  render();
}

function startPolygonDrawing() {
  state.drawMode = "polygon";
  state.region = {
    type: "polygon",
    points: [],
    center: null,
    radius: state.circleRadius,
  };
  drawStatusText("点击地图落点，拖点可改形状，点边上的 + 可插点，拖回起点附近会自动闭合");
  renderRegion();
}

function undoLastPolygonPoint() {
  if (state.region.type !== "polygon" || !state.region.points.length) {
    return;
  }
  state.region.points.pop();
  drawStatusText(
    state.region.points.length
      ? `已回退到 ${state.region.points.length} 个顶点`
      : "多边形已清空，继续点击地图可重新加点",
  );
  persistState();
  renderRegion();
}

function finishPolygonDrawing() {
  if (state.region.type !== "polygon" || state.region.points.length < 3) {
    window.alert("至少需要 3 个顶点才能形成多边形区域。");
    return;
  }
  state.drawMode = "polygon-closed";
  drawStatusText(`多边形已闭合，共 ${state.region.points.length} 个顶点，仍可继续编辑`);
  const metrics = currentRegionMetrics();
  state.lastGeneration.areaMeters2 = metrics.areaMeters2;
  state.lastGeneration.perimeterMeters = metrics.perimeterMeters;
  persistState();
  render();
}

function prepareRegionForMissionGeneration() {
  if (state.region.type === "polygon" && state.region.points.length >= 3) {
    state.drawMode = "polygon-closed";
    const metrics = currentRegionMetrics();
    state.lastGeneration.areaMeters2 = metrics.areaMeters2;
    state.lastGeneration.perimeterMeters = metrics.perimeterMeters;
    drawStatusText(`多边形区域已就绪，共 ${state.region.points.length} 个顶点，可直接生成航线`);
    return true;
  }

  if (state.region.type === "circle" && state.region.center) {
    const metrics = currentRegionMetrics();
    state.lastGeneration.areaMeters2 = metrics.areaMeters2;
    state.lastGeneration.perimeterMeters = metrics.perimeterMeters;
    drawStatusText(`圆形区域已就绪，半径 ${Math.round(state.region.radius)} m，可直接生成航线`);
    return true;
  }

  return false;
}

function startCircleDrawing() {
  state.drawMode = "circle-center";
  state.region = {
    type: "circle",
    points: [],
    center: null,
    radius: state.circleRadius,
  };
  drawStatusText("先点圆心，再点一次确定半径");
  renderRegion();
}

function clearRegionWithConfirm() {
  if (!state.region.type) {
    return;
  }
  if (window.confirm("确认清空当前区域吗？这会移除多边形 / 圆形边界。")) {
    clearRegionWithoutConfirm();
  }
}

function applyHeadingsFromRoute(waypoints) {
  for (let index = 0; index < waypoints.length; index += 1) {
    if (index < waypoints.length - 1) {
      waypoints[index].heading = Math.round(bearingDegrees(waypoints[index], waypoints[index + 1]));
    } else if (index > 0) {
      waypoints[index].heading = Math.round(bearingDegrees(waypoints[index - 1], waypoints[index]));
    }
  }
  return waypoints;
}

function horizontalIntersections(rotatedPolygon, y) {
  const xs = [];
  for (let index = 0; index < rotatedPolygon.length; index += 1) {
    const current = rotatedPolygon[index];
    const next = rotatedPolygon[(index + 1) % rotatedPolygon.length];
    const intersects =
      (current.y <= y && next.y > y) ||
      (next.y <= y && current.y > y);
    if (!intersects) {
      continue;
    }
    const ratio = (y - current.y) / (next.y - current.y);
    xs.push(current.x + ratio * (next.x - current.x));
  }
  return xs.sort((a, b) => a - b);
}

function generateGridRoute(boundaryPoints, angleDegrees) {
  const origin = averagePoint(boundaryPoints);
  const localBoundary = boundaryPoints.map((point) => latLngToLocal(point, origin));
  const rotatedBoundary = localBoundary.map((point) => rotatePoint(point, -angleDegrees));
  const metrics = currentRegionMetrics();
  const coverage = calculateCoverageMetrics();
  const laneSpacing = Math.max(coverage.sideSpacing, 0.8);
  const pointSpacing = Math.max(coverage.forwardSpacing, 0.8);
  const minY = Math.min(...rotatedBoundary.map((point) => point.y));
  const maxY = Math.max(...rotatedBoundary.map((point) => point.y));
  const route = [];
  let reverse = false;
  let lineCount = 0;

  for (let y = maxY; y >= minY; y -= laneSpacing) {
    const intersections = horizontalIntersections(rotatedBoundary, y);
    for (let index = 0; index + 1 < intersections.length; index += 2) {
      let start = { x: intersections[index], y };
      let end = { x: intersections[index + 1], y };
      if (Math.abs(end.x - start.x) < 1) {
        continue;
      }
      if (reverse) {
        [start, end] = [end, start];
      }
      const startLatLng = localToLatLng(rotatePoint(start, angleDegrees), origin);
      const endLatLng = localToLatLng(rotatePoint(end, angleDegrees), origin);
      const laneLength = haversineMeters(startLatLng, endLatLng);
      const steps = Math.max(Math.ceil(laneLength / pointSpacing), 1);
      for (let step = 0; step <= steps; step += 1) {
        const ratio = step / steps;
        const point = {
          lat: startLatLng.lat + (endLatLng.lat - startLatLng.lat) * ratio,
          lng: startLatLng.lng + (endLatLng.lng - startLatLng.lng) * ratio,
        };
        const previous = route[route.length - 1];
        if (!previous || haversineMeters(previous, point) > 0.2) {
          route.push(point);
          if (route.length > GENERATION_POINT_HARD_LIMIT) {
            throw new Error("GENERATION_POINT_LIMIT");
          }
        }
      }
      reverse = !reverse;
      lineCount += 1;
    }
  }

  return {
    route,
    lineCount,
    areaMeters2: metrics.areaMeters2,
    perimeterMeters: metrics.perimeterMeters,
  };
}

function generateCircularSurveyRoute() {
  if (state.region.type !== "circle" || !state.region.center) {
    return null;
  }

  const coverage = calculateCoverageMetrics();
  const laneSpacing = Math.max(coverage.sideSpacing, 8);
  const pointSpacing = Math.max(coverage.forwardSpacing, 6);
  const outerRadius = Math.max(Number(state.region.radius) || Number(state.circleRadius) || 0, 10);
  const radii = [];

  for (let radius = outerRadius; radius >= Math.max(laneSpacing * 0.55, 8); radius -= laneSpacing) {
    radii.push(radius);
  }
  if (!radii.length) {
    radii.push(outerRadius);
  }

  const route = [];
  radii.forEach((radius, ringIndex) => {
    const circumference = 2 * Math.PI * radius;
    const pointCount = Math.max(Math.round(circumference / pointSpacing), 18);
    const direction = ringIndex % 2 === 0 ? 1 : -1;
    const startAngle = ringIndex % 2 === 0 ? 0 : 360;

    for (let pointIndex = 0; pointIndex < pointCount; pointIndex += 1) {
      const angle = startAngle + direction * ((360 / pointCount) * pointIndex);
      route.push(
        offsetPoint(
          state.region.center,
          Math.cos(toRadians(angle)) * radius,
          Math.sin(toRadians(angle)) * radius,
        ),
      );
    }
  });

  return {
    route,
    lineCount: radii.length,
    areaMeters2: Math.PI * outerRadius * outerRadius,
    perimeterMeters: 2 * Math.PI * outerRadius,
  };
}

function connectRouteSegments(primaryRoute, secondaryRoute) {
  if (!primaryRoute.length) {
    return secondaryRoute;
  }
  if (!secondaryRoute.length) {
    return primaryRoute;
  }

  const primaryStart = primaryRoute[0];
  const primaryEnd = primaryRoute[primaryRoute.length - 1];
  const secondaryStart = secondaryRoute[0];
  const secondaryEnd = secondaryRoute[secondaryRoute.length - 1];

  const candidates = [
    {
      distance: haversineMeters(primaryEnd, secondaryStart),
      primary: primaryRoute,
      secondary: secondaryRoute,
    },
    {
      distance: haversineMeters(primaryEnd, secondaryEnd),
      primary: primaryRoute,
      secondary: [...secondaryRoute].reverse(),
    },
    {
      distance: haversineMeters(primaryStart, secondaryStart),
      primary: [...primaryRoute].reverse(),
      secondary: secondaryRoute,
    },
    {
      distance: haversineMeters(primaryStart, secondaryEnd),
      primary: [...primaryRoute].reverse(),
      secondary: [...secondaryRoute].reverse(),
    },
  ];

  const best = candidates.reduce((currentBest, candidate) =>
    candidate.distance < currentBest.distance ? candidate : currentBest,
  );

  const merged = [...best.primary];
  const secondaryPoints = [...best.secondary];
  const lastPrimary = merged[merged.length - 1];
  const firstSecondary = secondaryPoints[0];
  if (lastPrimary && firstSecondary && haversineMeters(lastPrimary, firstSecondary) < 0.2) {
    secondaryPoints.shift();
  }
  merged.push(...secondaryPoints);
  return merged;
}

function normalizeVector(vector) {
  const length = Math.hypot(vector.x, vector.y);
  if (!length) {
    return { x: 0, y: 0 };
  }
  return {
    x: vector.x / length,
    y: vector.y / length,
  };
}

function lineNormal(pointA, pointB) {
  const direction = normalizeVector({
    x: pointB.x - pointA.x,
    y: pointB.y - pointA.y,
  });
  return {
    x: -direction.y,
    y: direction.x,
  };
}

function offsetPolyline(points, offsetMeters) {
  if (points.length < 2) {
    return points;
  }

  const origin = averagePoint(points);
  const localPoints = points.map((point) => latLngToLocal(point, origin));
  const offsetPoints = localPoints.map((point, index) => {
    if (index === 0) {
      const normal = lineNormal(localPoints[0], localPoints[1]);
      return { x: point.x + normal.x * offsetMeters, y: point.y + normal.y * offsetMeters };
    }

    if (index === localPoints.length - 1) {
      const normal = lineNormal(localPoints[index - 1], localPoints[index]);
      return { x: point.x + normal.x * offsetMeters, y: point.y + normal.y * offsetMeters };
    }

    const previousNormal = lineNormal(localPoints[index - 1], localPoints[index]);
    const nextNormal = lineNormal(localPoints[index], localPoints[index + 1]);
    const averagedNormal = normalizeVector({
      x: previousNormal.x + nextNormal.x,
      y: previousNormal.y + nextNormal.y,
    });
    const fallbackNormal = normalizeVector(nextNormal);
    const normal = averagedNormal.x || averagedNormal.y ? averagedNormal : fallbackNormal;

    return {
      x: point.x + normal.x * offsetMeters,
      y: point.y + normal.y * offsetMeters,
    };
  });

  return offsetPoints.map((point) => localToLatLng(point, origin));
}

function poiCenterPoint() {
  if (state.poi) {
    return state.poi;
  }
  return null;
}

function gimbalPitchToTarget(waypoint, target) {
  const horizontalDistance = Math.max(haversineMeters(waypoint, target), 0.1);
  const verticalDistance = Number(state.poiAltitude) - Number(waypoint.altitude || state.defaultAltitude);
  return clamp(Math.round(toDegrees(Math.atan2(verticalDistance, horizontalDistance))), -90, 30);
}

function applyPoiLockToWaypoints() {
  syncStateFromForm();
  const poi = poiCenterPoint();
  if (!poi) {
    window.alert("请先设置一个 POI 目标中心。");
    return;
  }
  if (!state.waypoints.length) {
    window.alert("当前没有航点，无法应用 POI 锁定。");
    return;
  }
  if (!window.confirm("确认让全部航点朝向当前目标中心，并自动重算云台俯角吗？")) {
    return;
  }

  state.waypoints = state.waypoints.map((waypoint) => ({
    ...waypoint,
    heading: Math.round(bearingDegrees(waypoint, poi)),
    gimbalPitch: gimbalPitchToTarget(waypoint, poi),
    actionType: waypoint.actionType === "hover" ? waypoint.actionType : "poi",
    action: `${state.poiLabel || "POI"} 锁定`,
  }));
  persistState();
  render();
}

function setPoiFromPoint(point) {
  state.poi = {
    lat: Number(point.lat.toFixed(6)),
    lng: Number(point.lng.toFixed(6)),
  };
  persistState();
  render();
}

function startPoiPlacement() {
  state.drawMode = "poi";
  drawStatusText("点击地图设置 POI 目标中心");
}

function clearPoi() {
  if (!state.poi) {
    return;
  }
  if (!window.confirm("确认清空当前 POI 目标中心吗？")) {
    return;
  }
  state.poi = null;
  persistState();
  render();
}

function useRegionCenterAsPoi() {
  const center = orbitCenterPoint(true);
  if (!center) {
    window.alert("当前没有可用区域，无法自动提取中心。");
    return;
  }
  setPoiFromPoint(center);
}

function loadWaypoints(waypoints, generationMeta, options = {}) {
  const { fit = true } = options;
  state.waypoints = applyHeadingsFromRoute(waypoints);
  state.selectedWaypointId = state.waypoints[0] ? state.waypoints[0].id : null;
  state.lastGeneration = generationMeta;
  persistState();
  render();
  if (fit) {
    fitToTask();
  }
}

function regenerateCurrentMission() {
  if (!GENERATED_MISSION_TYPES.has(state.lastGeneration.generator)) {
    return false;
  }

  const generator = state.lastGeneration.generator;
  if (generator === "survey" || generator === "crosshatch") {
    const boundary = currentRegionBoundary();
    if (boundary.length >= 3) {
      generateSurveyMission({ fit: false });
      return true;
    }
    return false;
  }

  if (generator === "survey_rings") {
    if (state.region.type === "circle" && state.region.center) {
      generateSurveyMission({ fit: false });
      return true;
    }
    return false;
  }

  if (generator === "corridor" && state.measurePoints.length >= 2) {
    generateCorridorMission({ fit: false });
    return true;
  }

  if ((generator === "orbit" || generator === "five_way_orbit")) {
    generateOrbitMission({ fit: false });
    return true;
  }

  return false;
}

function refreshGlobalCameraUi() {
  const mode = elements.photoMode.value;
  const isTime = mode === "time";
  const isDistance = mode === "distance";
  const isWaypoint = mode === "waypoint";
  elements.intervalSeconds.disabled = !isTime;
  elements.intervalDistance.disabled = !isDistance;
  elements.intervalSecondsLabel.textContent = isTime ? "时间间隔 (s)" : "时间间隔 (当前未启用)";
  elements.intervalDistanceLabel.textContent = isDistance ? "距离间隔 (m)" : "距离间隔 (当前未启用)";
  elements.burstCountLabel.textContent = isWaypoint ? "每航点拍摄张数" : "每次触发张数";
}

function refreshWaypointCameraUi() {
  const mode = elements.wpPhotoMode.value;
  if (mode === "distance") {
    elements.wpPhotoIntervalLabel.textContent = "距离间隔 (m)";
    elements.wpPhotoInterval.disabled = false;
  } else if (mode === "time") {
    elements.wpPhotoIntervalLabel.textContent = "时间间隔 (s)";
    elements.wpPhotoInterval.disabled = false;
  } else if (mode === "waypoint") {
    elements.wpPhotoIntervalLabel.textContent = "每航点张数";
    elements.wpPhotoInterval.disabled = true;
  } else {
    elements.wpPhotoIntervalLabel.textContent = "拍照间隔";
    elements.wpPhotoInterval.disabled = mode === "inherit" || mode === "none";
  }
}

function generateSurveyMission(options = {}) {
  syncStateFromForm();
  prepareRegionForMissionGeneration();
  if (state.region.type === "circle" && state.surveyPattern === "rings") {
    const ringMission = generateCircularSurveyRoute();
    if (!ringMission) {
      window.alert("请先设置一个圆形区域。");
      return;
    }

    const waypoints = ringMission.route.map((point) =>
      makeWaypoint(point, {
        altitude: state.defaultAltitude,
        speed: state.defaultSpeed,
        heading: Math.round(bearingDegrees(point, state.region.center)),
        gimbalPitch: state.defaultGimbalPitch,
        actionType: "capture",
        action: "圆形同心环线拍照",
      }),
    );

    loadWaypoints(waypoints, {
      generator: "survey_rings",
      mainLineCount: ringMission.lineCount,
      areaMeters2: ringMission.areaMeters2,
      perimeterMeters: ringMission.perimeterMeters,
    }, options);
    return;
  }

  const boundary = currentRegionBoundary();
  if (boundary.length < 3) {
    window.alert("请先画一个多边形或圆形区域。");
    return;
  }

  let primary;
  try {
    primary = generateGridRoute(boundary, state.routeAngle);
  } catch (error) {
    if (error instanceof Error && error.message === "GENERATION_POINT_LIMIT") {
      window.alert("当前区域过大或重叠率过高，生成的航点数量超过安全上限。请提高飞行高度、降低重叠率，或缩小区域后再试。");
      return;
    }
    throw error;
  }
  let surveyPoints = primary.route;
  let totalLines = primary.lineCount;

  if (state.crosshatchEnabled) {
    let secondary;
    try {
      secondary = generateGridRoute(boundary, normalizeAngle(state.routeAngle + 90));
    } catch (error) {
      if (error instanceof Error && error.message === "GENERATION_POINT_LIMIT") {
        window.alert("交叉航线的航点数量超过安全上限。请降低重叠率、关闭交叉蛇形，或缩小区域后再试。");
        return;
      }
      throw error;
    }
    surveyPoints = connectRouteSegments(primary.route, secondary.route);
    totalLines += secondary.lineCount;
  }

  const waypoints = surveyPoints.map((point) =>
    makeWaypoint(point, {
      altitude: state.defaultAltitude,
      speed: state.defaultSpeed,
      gimbalPitch: state.defaultGimbalPitch,
      actionType: "capture",
      action: state.photoMode === "time" ? "等时间隔拍照" : state.photoMode === "distance" ? "等距离拍照" : "每航点拍照",
    }),
  );

  loadWaypoints(waypoints, {
    generator: state.crosshatchEnabled ? "crosshatch" : "survey",
    mainLineCount: totalLines,
    areaMeters2: primary.areaMeters2,
    perimeterMeters: primary.perimeterMeters,
  }, options);
}

function generateCorridorMission(options = {}) {
  syncStateFromForm();
  const centerline = state.measurePoints;
  if (centerline.length < 2) {
    window.alert("请先用测距工具画出至少 2 个点的中心线，再生成走廊航线。");
    return;
  }

  const coverage = calculateCoverageMetrics();
  const corridorWidth = Math.max(Number(state.corridorWidth) || 80, 10);
  const laneSpacing = Math.max(coverage.sideSpacing, 5);
  const laneCount = Math.max(Math.ceil(corridorWidth / laneSpacing), 1);
  const offsets = [];
  for (let index = 0; index < laneCount; index += 1) {
    offsets.push((index - (laneCount - 1) / 2) * laneSpacing);
  }

  const route = [];
  offsets.forEach((offset, index) => {
    const lane = offsetPolyline(centerline, offset);
    route.push(...(index % 2 === 0 ? lane : [...lane].reverse()));
  });

  const routeLength = totalDistanceMetersForWaypoints(route);
  const waypoints = route.map((point) =>
    makeWaypoint(point, {
      altitude: state.defaultAltitude,
      speed: state.defaultSpeed,
      gimbalPitch: state.defaultGimbalPitch,
      actionType: "capture",
      action:
        state.photoMode === "time"
          ? "走廊等时间隔拍照"
          : state.photoMode === "distance"
            ? "走廊等距离拍照"
            : "走廊航点拍照",
    }),
  );

  loadWaypoints(waypoints, {
    generator: "corridor",
    mainLineCount: laneCount,
    areaMeters2: routeLength * corridorWidth,
    perimeterMeters: 2 * (routeLength + corridorWidth),
  }, options);
}

function orbitCenterPoint(ignorePoi = false) {
  if (!ignorePoi && state.poi) {
    return state.poi;
  }
  if (state.region.type === "circle" && state.region.center) {
    return state.region.center;
  }
  const boundary = currentRegionBoundary();
  if (boundary.length) {
    return averagePoint(boundary);
  }
  return map.getCenter();
}

function generateOrbitMission(options = {}) {
  syncStateFromForm();
  prepareRegionForMissionGeneration();
  const center = orbitCenterPoint();
  const layers = Math.max(Number(state.buildingDensity), 2);
  const height = Math.max(Number(state.buildingHeight), 5);
  const standoff = Math.max(Number(state.buildingStandoff), 5);
  const loops = state.fiveWayMode ? 5 : layers;
  const pointsPerLoop = 18;
  const baseSpeed = Math.max(state.defaultSpeed * 0.7, 3);
  const waypoints = [];

  for (let loopIndex = 0; loopIndex < loops; loopIndex += 1) {
    const layerRatio = loops === 1 ? 0.5 : loopIndex / (loops - 1);
    const altitude = state.fiveWayMode
      ? height * (0.55 + layerRatio * 0.7)
      : height * (0.6 + layerRatio * 0.55);
    const gimbalPitch = state.fiveWayMode
      ? Math.round(-85 + layerRatio * 45)
      : Math.round(-75 + layerRatio * 30);
    const radius = standoff + loopIndex * 4;

    for (let pointIndex = 0; pointIndex < pointsPerLoop; pointIndex += 1) {
      const angle = (360 / pointsPerLoop) * pointIndex;
      const point = offsetPoint(
        center,
        Math.cos(toRadians(angle)) * radius,
        Math.sin(toRadians(angle)) * radius,
      );
      waypoints.push(
        makeWaypoint(point, {
          altitude,
          speed: baseSpeed,
          heading: Math.round(bearingDegrees(point, center)),
          gimbalPitch,
          actionType: "capture",
          action: state.fiveWayMode ? "五向建模环绕" : "建筑环绕",
        }),
      );
    }
  }

  loadWaypoints(waypoints, {
    generator: state.fiveWayMode ? "five_way_orbit" : "orbit",
    mainLineCount: loops,
    areaMeters2: Math.PI * standoff * standoff,
    perimeterMeters: 2 * Math.PI * standoff,
  }, options);
}

function createDemoRegion(center) {
  const width = 320;
  const height = 220;
  const points = [
    offsetPoint(center, -width / 2, height / 2),
    offsetPoint(center, width / 2, height / 2),
    offsetPoint(center, width / 2, -height / 2),
    offsetPoint(center, -width / 2, -height / 2),
  ];
  state.region = {
    type: "polygon",
    points,
    center: null,
    radius: state.circleRadius,
  };
  const metrics = currentRegionMetrics();
  state.lastGeneration.areaMeters2 = metrics.areaMeters2;
  state.lastGeneration.perimeterMeters = metrics.perimeterMeters;
  drawStatusText("已生成示例区域");
}

function generateDemoMission() {
  syncStateFromForm();
  createDemoRegion(map.getCenter());
  renderRegion();
  generateSurveyMission();
}

function summarizeSegment(waypoints, index) {
  const durationMinutes = estimateDurationMinutesForWaypoints(waypoints);
  const photoPlan = estimatePhotoPlanForWaypoints(waypoints);
  const storageMb = estimateStorageMbForWaypoints(waypoints);
  const distanceMeters = totalDistanceMetersForWaypoints(waypoints);
  const transition = homeTransitionMetricsForWaypoints(waypoints);
  const windowMinutes = Math.max(getUsableWindowMinutes(), 1);
  let status = "good";
  let statusLabel = "在安全窗口内";

  if (durationMinutes > windowMinutes) {
    status = "danger";
    statusLabel = "超出单电池安全窗口";
  } else if (durationMinutes > windowMinutes * 0.9) {
    status = "warn";
    statusLabel = "接近单电池上限";
  } else if (durationMinutes > windowMinutes * 0.75) {
    status = "info";
    statusLabel = "时长较紧";
  }

  return {
    index,
    waypointCount: waypoints.length,
    distanceMeters,
    transitionDistanceMeters: transition.totalDistanceMeters,
    durationMinutes,
    photoPlan,
    photoCount: photoPlan.total,
    storageMb,
    status,
    statusLabel,
  };
}

function splitMissions() {
  if (!state.waypoints.length) {
    return [];
  }

  const minWaypoints = Math.max(Number(state.minWaypointsPerMission), 2);
  const maxWaypoints = Math.max(Number(state.maxWaypointsPerMission), minWaypoints);
  const maxWindowMinutes = Math.max(getUsableWindowMinutes(), 1);
  const segments = [];

  let current = [];

  const pushSegment = () => {
    if (!current.length) {
      return;
    }
    const segmentWaypoints = [...current];
    const summary = summarizeSegment(segmentWaypoints, segments.length + 1);
    segments.push({
      aircraftName: state.aircraftName,
      missionName: `${state.missionName}-P${segments.length + 1}`,
      segmentIndex: segments.length + 1,
      completionAction: state.completionAction,
      photoMode: state.photoMode,
      imageQuality: state.imageQuality,
      flyToWaylineMode: state.flyToWaylineMode,
      exitOnRcLost: state.exitOnRcLost,
      executeRcLostAction: state.executeRcLostAction,
      takeoffSecurityHeight: state.takeoffSecurityHeight,
      globalTransitionSpeed: state.globalTransitionSpeed,
      waypoints: segmentWaypoints,
      summary,
    });
    current = [];
  };

  state.waypoints.forEach((waypoint, index) => {
    current.push(waypoint);
    const isLast = index === state.waypoints.length - 1;
    if (isLast) {
      pushSegment();
      return;
    }

    const reachedMaxCount = current.length >= maxWaypoints;
    const reachedMinCount = current.length >= minWaypoints;
    const durationMinutes = estimateDurationMinutesForWaypoints(current);
    const nextDurationMinutes = estimateDurationMinutesForWaypoints([...current, state.waypoints[index + 1]]);
    const willExceedWindow = nextDurationMinutes > maxWindowMinutes;

    if (reachedMaxCount || (reachedMinCount && durationMinutes > 0 && willExceedWindow)) {
      pushSegment();
    }
  });

  if (segments.length >= 2 && segments[segments.length - 1].waypoints.length < minWaypoints) {
    const tail = segments[segments.length - 1];
    const previous = segments[segments.length - 2];
    const mergedWaypoints = previous.waypoints.concat(tail.waypoints);
    if (
      mergedWaypoints.length <= maxWaypoints &&
      estimateDurationMinutesForWaypoints(mergedWaypoints) <= maxWindowMinutes * 1.1
    ) {
      previous.waypoints = mergedWaypoints;
      previous.summary = summarizeSegment(previous.waypoints, previous.segmentIndex);
      segments.pop();
    }
  }

  return segments;
}

function sanitizeFilename(value) {
  return value.replace(/[\\/:*?"<>|]/g, "-");
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = sanitizeFilename(filename);
  link.click();
  URL.revokeObjectURL(url);
}

function exportMissionJson() {
  const photoPlan = estimatePhotoPlan();
  const payload = {
    ...serializeState(),
    stats: {
      distanceMeters: totalDistanceMeters(),
      durationMinutes: estimateDurationMinutes(),
      photoCount: photoPlan.total,
      photoPlan,
      storageMb: estimateStorageMb(),
      segmentCount: computeSegmentCount(),
      coverage: calculateCoverageMetrics(),
    },
  };
  downloadFile(`${state.missionName}.json`, JSON.stringify(payload, null, 2), "application/json");
}

function exportMissionCsv() {
  const header = [
    "index",
    "latitude",
    "longitude",
    "altitude_m",
    "speed_mps",
    "heading_deg",
    "gimbal_pitch_deg",
    "action_type",
    "photo_mode",
    "photo_interval",
    "photo_quality",
    "action",
  ].join(",");

  const rows = state.waypoints.map((waypoint, index) =>
    [
      index + 1,
      waypoint.lat,
      waypoint.lng,
      waypoint.altitude,
      waypoint.speed,
      waypoint.heading,
      waypoint.gimbalPitch,
      waypoint.actionType,
      waypoint.photoMode,
      waypoint.photoInterval,
      waypoint.photoQuality,
      `"${String(waypoint.action || "").replaceAll('"', '""')}"`,
    ].join(","),
  );

  downloadFile(`${state.missionName}.csv`, [header, ...rows].join("\n"), "text/csv");
}

function exportMissionKml() {
  const lineString = state.waypoints
    .map((waypoint) => `${waypoint.lng},${waypoint.lat},${waypoint.altitude}`)
    .join(" ");

  const placemarks = state.waypoints
    .map(
      (waypoint, index) => `
        <Placemark>
          <name>WP-${index + 1}</name>
          <description>${waypoint.action || "航点"}</description>
          <Point>
            <coordinates>${waypoint.lng},${waypoint.lat},${waypoint.altitude}</coordinates>
          </Point>
        </Placemark>`,
    )
    .join("");

  const content = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>${state.missionName}</name>
    <description>${state.aircraftName} / ${state.cameraModel} / ${state.photoMode}</description>
    <Placemark>
      <name>${state.missionName}</name>
      <LineString>
        <tessellate>1</tessellate>
        <altitudeMode>relativeToGround</altitudeMode>
        <coordinates>${lineString}</coordinates>
      </LineString>
    </Placemark>
    ${placemarks}
  </Document>
</kml>`;

  downloadFile(`${state.missionName}.kml`, content, "application/vnd.google-earth.kml+xml");
}

function buildMissionReportHtml() {
  const stats = missionStatsData();
  const quality = missionQualityItems();
  const segments = splitMissions();
  const generatedAt = new Date().toLocaleString("zh-CN");

  const statCards = stats
    .map(
      ([label, value]) => `
        <div class="stat">
          <span>${xmlEscape(label)}</span>
          <strong>${xmlEscape(value)}</strong>
        </div>
      `,
    )
    .join("");

  const qualityCards = quality
    .map(
      (item) => `
        <article class="quality ${item.level}">
          <h3>${xmlEscape(item.title)}</h3>
          <p>${xmlEscape(item.body)}</p>
        </article>
      `,
    )
    .join("");

  const segmentCards = segments
    .map((segment) => {
      const summary = segment.summary || summarizeSegment(segment.waypoints, segment.segmentIndex);
      return `
        <article class="segment ${summary.status}">
          <h3>架次 P${segment.segmentIndex}</h3>
          <p>${xmlEscape(summary.statusLabel)}</p>
          <ul>
            <li>航点数：${summary.waypointCount}</li>
            <li>航线长度：${xmlEscape(formatDistance(summary.distanceMeters))}</li>
            ${summary.transitionDistanceMeters > 0 ? `<li>起降补航：${xmlEscape(formatDistance(summary.transitionDistanceMeters))}</li>` : ""}
            <li>预计飞行时间：${xmlEscape(formatDuration(summary.durationMinutes))}</li>
            <li>拍照数量：${summary.photoCount}</li>
            <li>预计文件大小：${xmlEscape(formatStorage(summary.storageMb))}</li>
          </ul>
        </article>
      `;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${xmlEscape(state.missionName)} 任务报告</title>
    <style>
      :root {
        color-scheme: light;
        --bg: #f4efe6;
        --card: #fffdf8;
        --line: rgba(24, 37, 43, 0.1);
        --text: #18252b;
        --muted: #56676d;
        --good: #126e68;
        --info: #56708f;
        --warn: #a9781d;
        --danger: #b5482f;
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        padding: 32px;
        font-family: "Avenir Next", "PingFang SC", "Segoe UI", sans-serif;
        color: var(--text);
        background: linear-gradient(180deg, #faf7f1 0%, var(--bg) 100%);
      }
      h1, h2, h3, p { margin: 0; }
      .sheet {
        max-width: 1180px;
        margin: 0 auto;
        display: grid;
        gap: 18px;
      }
      .hero, .card, .quality, .segment {
        background: var(--card);
        border: 1px solid var(--line);
        border-radius: 20px;
        padding: 20px;
      }
      .hero {
        display: grid;
        gap: 10px;
      }
      .eyebrow {
        color: var(--good);
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.14em;
        text-transform: uppercase;
      }
      .muted {
        color: var(--muted);
        line-height: 1.6;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 16px;
      }
      .stats {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
      }
      .stat {
        padding: 14px;
        border-radius: 16px;
        background: rgba(18, 110, 104, 0.06);
      }
      .stat span {
        display: block;
        margin-bottom: 6px;
        font-size: 13px;
        color: var(--muted);
      }
      .stat strong {
        font-family: "SFMono-Regular", Menlo, monospace;
        font-size: 16px;
      }
      .stack {
        display: grid;
        gap: 12px;
      }
      .quality.good, .segment.good { border-left: 4px solid var(--good); }
      .quality.info, .segment.info { border-left: 4px solid var(--info); }
      .quality.warn, .segment.warn { border-left: 4px solid var(--warn); }
      .quality.danger, .segment.danger { border-left: 4px solid var(--danger); }
      .quality p, .segment p { margin-top: 8px; color: var(--muted); line-height: 1.55; }
      ul {
        margin: 12px 0 0;
        padding-left: 18px;
        color: var(--muted);
        line-height: 1.6;
      }
      .meta {
        display: grid;
        gap: 10px;
      }
      .meta-row {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        padding-bottom: 10px;
        border-bottom: 1px dashed rgba(24, 37, 43, 0.08);
      }
      .meta-row:last-child { border-bottom: none; padding-bottom: 0; }
      @media print {
        body { padding: 0; background: #fff; }
        .hero, .card, .quality, .segment { box-shadow: none; }
      }
      @media (max-width: 800px) {
        body { padding: 16px; }
        .grid, .stats { grid-template-columns: 1fr; }
      }
    </style>
  </head>
  <body>
    <main class="sheet">
      <section class="hero">
        <p class="eyebrow">Mission Report</p>
        <h1>${xmlEscape(state.missionName)}</h1>
        <p class="muted">为 ${xmlEscape(state.aircraftName)} 生成的本地任务报告，导出时间 ${xmlEscape(generatedAt)}。</p>
      </section>

      <section class="grid">
        <article class="card meta">
          <h2>任务概况</h2>
          <div class="meta-row"><span>机型</span><strong>${xmlEscape(state.aircraftName)}</strong></div>
          <div class="meta-row"><span>相机</span><strong>${xmlEscape(state.cameraModel)}</strong></div>
          <div class="meta-row"><span>当前位置 / 城市</span><strong>${xmlEscape(state.locationLabel)}</strong></div>
          <div class="meta-row"><span>Home Point</span><strong>${xmlEscape(state.homePoint ? `${state.homePoint.lat.toFixed(4)}, ${state.homePoint.lng.toFixed(4)}` : "未设置")}</strong></div>
          <div class="meta-row"><span>电池模型</span><strong>${xmlEscape(state.batteryProfile === "plus" ? "长续航电池" : "短续航电池")}</strong></div>
          <div class="meta-row"><span>完成后动作</span><strong>${xmlEscape(completionActionLabel())}</strong></div>
          <div class="meta-row"><span>地图源</span><strong>${xmlEscape(state.basemap === "grid" ? "本地工程网格" : "OpenStreetMap")}</strong></div>
        </article>
        <article class="card meta">
          <h2>执行参数</h2>
          <div class="meta-row"><span>飞向首航线</span><strong>${xmlEscape(flyToWaylineLabel())}</strong></div>
          <div class="meta-row"><span>失联策略</span><strong>${xmlEscape(rcLostSummaryLabel())}</strong></div>
          <div class="meta-row"><span>起飞安全高度</span><strong>${xmlEscape(formatNumber(state.takeoffSecurityHeight, 1))} m</strong></div>
          <div class="meta-row"><span>过渡速度</span><strong>${xmlEscape(formatNumber(state.globalTransitionSpeed, 1))} m/s</strong></div>
          <div class="meta-row"><span>主航线角度</span><strong>${xmlEscape(formatNumber(state.routeAngle, 0))}°</strong></div>
          <div class="meta-row"><span>POI 目标</span><strong>${xmlEscape(state.poi ? `${state.poiLabel || "POI"} / ${state.poi.lat.toFixed(4)}, ${state.poi.lng.toFixed(4)}` : "未设置")}</strong></div>
          <div class="meta-row"><span>单电池安全窗口</span><strong>${xmlEscape(formatDuration(getUsableWindowMinutes()))}</strong></div>
        </article>
      </section>

      <section class="card">
        <h2>任务统计</h2>
        <div class="stats">${statCards}</div>
      </section>

      <section class="card stack">
        <h2>任务质检</h2>
        ${qualityCards}
      </section>

      <section class="card stack">
        <h2>架次预览</h2>
        ${segmentCards || "<p class=\"muted\">当前还没有可用架次。</p>"}
      </section>
    </main>
  </body>
</html>`;
}

function exportMissionReportHtml() {
  downloadFile(
    `${state.missionName}-report.html`,
    buildMissionReportHtml(),
    "text/html",
  );
}

function xmlEscape(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function wpmlFinishActionValue() {
  if (state.completionAction === "land") {
    return "autoLand";
  }
  if (state.completionAction === "hover") {
    return "noAction";
  }
  return "goHome";
}

function wpmlActionGroupXml(waypoint, index) {
  const photoMode = waypoint.photoMode === "inherit" ? state.photoMode : waypoint.photoMode;
  const quality = waypoint.photoQuality === "inherit" ? state.imageQuality : waypoint.photoQuality;
  if (photoMode === "none") {
    return "";
  }

  const suffix = `${sanitizeFilename(state.missionName)}-${index + 1}-${quality}`;
  return `
      <wpml:actionGroup>
        <wpml:actionGroupId>${index}</wpml:actionGroupId>
        <wpml:actionGroupStartIndex>${index}</wpml:actionGroupStartIndex>
        <wpml:actionGroupEndIndex>${index}</wpml:actionGroupEndIndex>
        <wpml:actionGroupMode>sequence</wpml:actionGroupMode>
        <wpml:actionTrigger>
          <wpml:actionTriggerType>reachPoint</wpml:actionTriggerType>
        </wpml:actionTrigger>
        <wpml:action>
          <wpml:actionId>${index * 2}</wpml:actionId>
          <wpml:actionActuatorFunc>gimbalRotate</wpml:actionActuatorFunc>
          <wpml:actionActuatorFuncParam>
            <wpml:gimbalRotateMode>absoluteAngle</wpml:gimbalRotateMode>
            <wpml:gimbalPitchRotateEnable>1</wpml:gimbalPitchRotateEnable>
            <wpml:gimbalPitchRotateAngle>${Math.round(waypoint.gimbalPitch)}</wpml:gimbalPitchRotateAngle>
            <wpml:gimbalRollRotateEnable>0</wpml:gimbalRollRotateEnable>
            <wpml:gimbalRollRotateAngle>0</wpml:gimbalRollRotateAngle>
            <wpml:gimbalYawRotateEnable>0</wpml:gimbalYawRotateEnable>
            <wpml:gimbalYawRotateAngle>0</wpml:gimbalYawRotateAngle>
            <wpml:gimbalRotateTimeEnable>0</wpml:gimbalRotateTimeEnable>
            <wpml:gimbalRotateTime>0</wpml:gimbalRotateTime>
            <wpml:payloadPositionIndex>0</wpml:payloadPositionIndex>
          </wpml:actionActuatorFuncParam>
        </wpml:action>
        <wpml:action>
          <wpml:actionId>${index * 2 + 1}</wpml:actionId>
          <wpml:actionActuatorFunc>takePhoto</wpml:actionActuatorFunc>
          <wpml:actionActuatorFuncParam>
            <wpml:fileSuffix>${xmlEscape(suffix)}</wpml:fileSuffix>
            <wpml:payloadPositionIndex>0</wpml:payloadPositionIndex>
          </wpml:actionActuatorFuncParam>
        </wpml:action>
      </wpml:actionGroup>`;
}

function buildWpmlTemplateXml() {
  const now = Date.now();
  const useStraightLine = state.useStraightLine ? 1 : 0;
  const placemarks = state.waypoints
    .map(
      (waypoint, index) => `
    <Placemark>
      <Point>
        <coordinates>${waypoint.lng},${waypoint.lat}</coordinates>
      </Point>
      <wpml:index>${index}</wpml:index>
      <wpml:ellipsoidHeight>${formatNumber(waypoint.altitude, 2)}</wpml:ellipsoidHeight>
      <wpml:height>${formatNumber(waypoint.altitude, 2)}</wpml:height>
      <wpml:useGlobalHeight>0</wpml:useGlobalHeight>
      <wpml:useGlobalSpeed>0</wpml:useGlobalSpeed>
      <wpml:useGlobalHeadingParam>1</wpml:useGlobalHeadingParam>
      <wpml:useGlobalTurnParam>1</wpml:useGlobalTurnParam>
      <wpml:gimbalPitchAngle>${Math.round(waypoint.gimbalPitch)}</wpml:gimbalPitchAngle>
    </Placemark>`,
    )
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:wpml="http://www.dji.com/wpmz/1.0.2">
  <Document>
    <wpml:author>Codex</wpml:author>
    <wpml:createTime>${now}</wpml:createTime>
    <wpml:updateTime>${now}</wpml:updateTime>
    <wpml:missionConfig>
      <wpml:flyToWaylineMode>${state.flyToWaylineMode}</wpml:flyToWaylineMode>
      <wpml:finishAction>${wpmlFinishActionValue()}</wpml:finishAction>
      <wpml:exitOnRCLost>${state.exitOnRcLost}</wpml:exitOnRCLost>
      <wpml:executeRCLostAction>${state.executeRcLostAction}</wpml:executeRCLostAction>
      <wpml:takeOffSecurityHeight>${formatNumber(state.takeoffSecurityHeight, 1)}</wpml:takeOffSecurityHeight>
      <wpml:globalTransitionalSpeed>${formatNumber(state.globalTransitionSpeed, 1)}</wpml:globalTransitionalSpeed>
    </wpml:missionConfig>
    <Folder>
      <wpml:templateType>waypoint</wpml:templateType>
      <wpml:templateId>0</wpml:templateId>
      <wpml:waylineCoordinateSysParam>
        <wpml:coordinateMode>WGS84</wpml:coordinateMode>
        <wpml:heightMode>EGM96</wpml:heightMode>
        <wpml:globalShootHeight>${formatNumber(state.defaultAltitude, 2)}</wpml:globalShootHeight>
        <wpml:positioningType>GPS</wpml:positioningType>
      </wpml:waylineCoordinateSysParam>
      <wpml:autoFlightSpeed>${formatNumber(state.defaultSpeed, 1)}</wpml:autoFlightSpeed>
      <wpml:gimbalPitchMode>usePointSetting</wpml:gimbalPitchMode>
      <wpml:globalWaypointHeadingParam>
        <wpml:waypointHeadingMode>followWayline</wpml:waypointHeadingMode>
        <wpml:waypointHeadingAngle>${Math.round(state.routeAngle)}</wpml:waypointHeadingAngle>
        <wpml:waypointHeadingPathMode>${state.headingPathMode}</wpml:waypointHeadingPathMode>
      </wpml:globalWaypointHeadingParam>
      <wpml:globalWaypointTurnMode>toPointAndStopWithDiscontinuityCurvature</wpml:globalWaypointTurnMode>
      <wpml:globalUseStraightLine>${useStraightLine}</wpml:globalUseStraightLine>
      ${placemarks}
    </Folder>
  </Document>
</kml>`;
}

function buildWpmlWaylinesXml() {
  const placemarks = state.waypoints
    .map(
      (waypoint, index) => `
      <Placemark>
        <Point>
          <coordinates>${waypoint.lng},${waypoint.lat}</coordinates>
        </Point>
        <wpml:index>${index}</wpml:index>
        <wpml:executeHeight>${formatNumber(waypoint.altitude, 2)}</wpml:executeHeight>
        <wpml:waypointSpeed>${formatNumber(waypoint.speed, 1)}</wpml:waypointSpeed>
        <wpml:useGlobalHeadingParam>1</wpml:useGlobalHeadingParam>
        <wpml:useGlobalTurnParam>1</wpml:useGlobalTurnParam>
        <wpml:gimbalPitchAngle>${Math.round(waypoint.gimbalPitch)}</wpml:gimbalPitchAngle>${wpmlActionGroupXml(waypoint, index)}
      </Placemark>`,
    )
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:wpml="http://www.dji.com/wpmz/1.0.2">
  <Document>
    <wpml:missionConfig>
      <wpml:flyToWaylineMode>${state.flyToWaylineMode}</wpml:flyToWaylineMode>
      <wpml:finishAction>${wpmlFinishActionValue()}</wpml:finishAction>
      <wpml:exitOnRCLost>${state.exitOnRcLost}</wpml:exitOnRCLost>
      <wpml:executeRCLostAction>${state.executeRcLostAction}</wpml:executeRCLostAction>
      <wpml:takeOffSecurityHeight>${formatNumber(state.takeoffSecurityHeight, 1)}</wpml:takeOffSecurityHeight>
      <wpml:globalTransitionalSpeed>${formatNumber(state.globalTransitionSpeed, 1)}</wpml:globalTransitionalSpeed>
    </wpml:missionConfig>
    <Folder>
      <wpml:templateId>0</wpml:templateId>
      <wpml:executeHeightMode>WGS84</wpml:executeHeightMode>
      <wpml:waylineId>0</wpml:waylineId>
      <wpml:autoFlightSpeed>${formatNumber(state.defaultSpeed, 1)}</wpml:autoFlightSpeed>${placemarks}
    </Folder>
  </Document>
</kml>`;
}

async function exportDjiWpmlKmz() {
  if (!state.waypoints.length) {
    window.alert("当前没有航点，无法导出 DJI WPML KMZ。");
    return;
  }
  if (typeof JSZip === "undefined") {
    window.alert("本地打包模块未加载成功，暂时无法导出 KMZ。");
    return;
  }

  const zip = new JSZip();
  const folder = zip.folder("wpmz");
  folder.file("template.kml", buildWpmlTemplateXml());
  folder.file("waylines.wpml", buildWpmlWaylinesXml());
  folder.folder("res");

  const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${sanitizeFilename(state.missionName)}-dji-wpml-experimental.kmz`;
  link.click();
  URL.revokeObjectURL(url);
}

async function buildDjiWpmlKmzBlob() {
  const zip = new JSZip();
  const folder = zip.folder("wpmz");
  folder.file("template.kml", buildWpmlTemplateXml());
  folder.file("waylines.wpml", buildWpmlWaylinesXml());
  folder.folder("res");
  return zip.generateAsync({ type: "blob", compression: "DEFLATE" });
}

function djiFlyBundleInstructions(controllerLabel) {
  const today = new Date().toLocaleString("zh-CN");
  return `DJI Fly 替换包说明
生成时间: ${today}
任务名称: ${state.missionName}
目标遥控器: ${controllerLabel}

我查到的更可靠链路是:
1. 在 DJI Fly 里先手动创建一个临时航点任务
2. 在遥控器的 Android 存储中找到 /Android/data/dji.go.v5/files/waypoint
3. 找到刚创建的临时任务 KMZ
4. 把本包里的 KMZ 改成和临时任务一模一样的文件名
5. 再替换掉那个临时任务文件

重要说明:
- 这条“替换临时任务 KMZ”的方式是第三方工具常见做法，不是我查到的 DJI 官方 RC 2 / RC Pro 2 直接导入按钮
- 我没有查到 DJI Fly 在 RC 2 / RC Pro 2 上对外部航点提供官方公开的直接导入说明
- RC Pro 2 若也是用 DJI Fly，这个目录大概率相同，但这里属于基于 Android / DJI Fly 存储结构的推断，不敢假装成 DJI 官方明确承诺
- install_dji_fly_mission.sh 是我额外给你的实验脚本，不是 DJI 官方工具；它需要遥控器侧能运行 shell，或者你通过 ADB/Termux/类似环境执行
- 本次导出的 WPML 默认会写入直线连接航点，优先避免蛇形任务在 DJI Fly 中被平滑成圆弧
- DJI Fly 的预览界面仍有可能把直线任务画得很怪，这一点是第三方转换器社区反复提到的显示问题；正式飞行前请先做低风险验证

你现在能直接用这个包做的事:
- 先把它导出到 Mac、本地磁盘、SD/TF 卡目录
- 手工替换到 RC 2 / RC Pro 2 的 DJI Fly 航点目录
- 或者试试包里的 install_dji_fly_mission.sh 做实验替换
`;
}

function djiFlyAndroidInstallerScript(kmzName) {
  return `#!/system/bin/sh
set -eu

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
SOURCE_KMZ="$SCRIPT_DIR/${kmzName}"

if [ ! -f "$SOURCE_KMZ" ]; then
  echo "未找到同目录下的 KMZ: $SOURCE_KMZ"
  exit 1
fi

TARGET_DIR=""
for CANDIDATE in \
  "/sdcard/Android/data/dji.go.v5/files/waypoint" \
  "/storage/emulated/0/Android/data/dji.go.v5/files/waypoint"
do
  if [ -d "$CANDIDATE" ]; then
    TARGET_DIR="$CANDIDATE"
    break
  fi
done

if [ -z "$TARGET_DIR" ]; then
  echo "没有找到 DJI Fly 航点目录。"
  echo "请先在 DJI Fly 里创建一个临时任务，再重试。"
  exit 2
fi

echo "已找到目录: $TARGET_DIR"
echo "请输入你刚在 DJI Fly 中创建的临时任务文件名。"
echo "可以只输名字，也可以直接输 xxx.kmz"
printf "临时任务文件名: "
read TARGET_NAME

if [ -z "$TARGET_NAME" ]; then
  echo "未输入文件名，已取消。"
  exit 3
fi

case "$TARGET_NAME" in
  *.kmz) TARGET_FILE="$TARGET_NAME" ;;
  *) TARGET_FILE="$TARGET_NAME.kmz" ;;
esac

DEST="$TARGET_DIR/$TARGET_FILE"
BACKUP="$DEST.bak"

if [ -f "$DEST" ]; then
  cp "$DEST" "$BACKUP"
  echo "已备份原文件: $BACKUP"
fi

cp "$SOURCE_KMZ" "$DEST"
echo "已替换: $DEST"
echo "现在回到 DJI Fly 里检查这个临时任务。"
`;
}

async function exportDjiFlyTransferBundle() {
  if (!state.waypoints.length) {
    window.alert("当前没有航点，无法导出 DJI Fly 替换包。");
    return;
  }
  if (typeof JSZip === "undefined") {
    window.alert("本地打包模块未加载成功，暂时无法导出替换包。");
    return;
  }

  const raw = window.prompt("选择遥控器: 输入 rc2 或 rcpro2", "rc2");
  if (!raw) {
    return;
  }
  const normalized = raw.trim().toLowerCase();
  const controllerLabel = normalized === "rcpro2" ? "DJI RC Pro 2" : "DJI RC 2";
  const folderName = `${sanitizeFilename(state.missionName)}-${normalized === "rcpro2" ? "RC-Pro-2" : "RC-2"}-DJI-Fly-替换包`;
  const kmzName = `${sanitizeFilename(state.missionName)}.kmz`;
  const kmzBlob = await buildDjiWpmlKmzBlob();
  const readme = djiFlyBundleInstructions(controllerLabel);
  const installerScript = djiFlyAndroidInstallerScript(kmzName);

  if ("showDirectoryPicker" in window) {
    try {
      const rootHandle = await window.showDirectoryPicker({ mode: "readwrite" });
      const bundleHandle = await rootHandle.getDirectoryHandle(folderName, { create: true });
      const kmzHandle = await bundleHandle.getFileHandle(kmzName, { create: true });
      const kmzWritable = await kmzHandle.createWritable();
      await kmzWritable.write(kmzBlob);
      await kmzWritable.close();

      const readmeHandle = await bundleHandle.getFileHandle("README-DJI-Fly-替换说明.txt", { create: true });
      const readmeWritable = await readmeHandle.createWritable();
      await readmeWritable.write(readme);
      await readmeWritable.close();

      const scriptHandle = await bundleHandle.getFileHandle("install_dji_fly_mission.sh", { create: true });
      const scriptWritable = await scriptHandle.createWritable();
      await scriptWritable.write(installerScript);
      await scriptWritable.close();

      window.alert(`DJI Fly 替换包已导出到你选择的位置:\n${folderName}`);
      return;
    } catch (error) {
      console.warn("目录导出失败，改为 ZIP 下载。", error);
    }
  }

  const zip = new JSZip();
  const folder = zip.folder(folderName);
  folder.file(kmzName, kmzBlob);
  folder.file("README-DJI-Fly-替换说明.txt", readme);
  folder.file("install_dji_fly_mission.sh", installerScript);
  const bundleBlob = await zip.generateAsync({ type: "blob", compression: "DEFLATE" });
  downloadFile(`${folderName}.zip`, bundleBlob, "application/zip");
}

function exportSegmentedMissions() {
  const segments = splitMissions();
  if (!segments.length) {
    window.alert("当前没有可裁分的航线。");
    return;
  }
  downloadFile(
    `${state.missionName}-segments.json`,
    JSON.stringify({ segments }, null, 2),
    "application/json",
  );
}

function pruneRedundantWaypoints() {
  if (state.waypoints.length < 3) {
    window.alert("至少需要 3 个航点，才能清理中间的多余航点。");
    return;
  }

  const kept = [state.waypoints[0]];
  let removedCount = 0;

  for (let index = 1; index < state.waypoints.length - 1; index += 1) {
    const previous = kept[kept.length - 1];
    const current = state.waypoints[index];
    const next = state.waypoints[index + 1];
    if (waypointIsRedundant(previous, current, next)) {
      removedCount += 1;
      continue;
    }
    kept.push(current);
  }

  kept.push(state.waypoints[state.waypoints.length - 1]);

  if (!removedCount) {
    window.alert("当前没有识别到可删除的多余航点。");
    return;
  }

  if (!window.confirm(`确认删除 ${removedCount} 个多余航点吗？会保留整体航线方向。`)) {
    return;
  }

  state.waypoints = applyHeadingsFromRoute(kept);
  if (!state.waypoints.some((waypoint) => waypoint.id === state.selectedWaypointId)) {
    state.selectedWaypointId = state.waypoints[0]?.id || null;
  }
  persistState();
  render();
}

function hasGeneratedMission() {
  return GENERATED_MISSION_TYPES.has(state.lastGeneration.generator);
}

function cameraRegenerationState() {
  return JSON.stringify({
    generator: state.lastGeneration.generator,
    routeAngle: state.routeAngle,
    defaultAltitude: state.defaultAltitude,
    defaultSpeed: state.defaultSpeed,
    defaultGimbalPitch: state.defaultGimbalPitch,
    photoMode: state.photoMode,
    intervalSeconds: state.intervalSeconds,
    intervalDistance: state.intervalDistance,
    burstCount: state.burstCount,
    imageQuality: state.imageQuality,
    forwardOverlap: state.forwardOverlap,
    sideOverlap: state.sideOverlap,
    crosshatchEnabled: state.crosshatchEnabled,
    fiveWayMode: state.fiveWayMode,
    surveyPattern: state.surveyPattern,
    buildingHeight: state.buildingHeight,
    buildingDensity: state.buildingDensity,
    buildingStandoff: state.buildingStandoff,
    corridorWidth: state.corridorWidth,
  });
}

function liveGlobalFlightDefaults() {
  return {
    defaultAltitude: Number(state.defaultAltitude) || 0,
    defaultSpeed: Number(state.defaultSpeed) || 0,
    defaultGimbalPitch: Number(state.defaultGimbalPitch) || 0,
  };
}

function approximatelyEqual(left, right, tolerance = 0.05) {
  return Math.abs(Number(left) - Number(right)) <= tolerance;
}

function refreshWaypointsFromLiveGlobals(previous) {
  if (!state.waypoints.length) {
    return false;
  }

  let changed = false;
  state.waypoints = state.waypoints.map((waypoint) => {
    const nextWaypoint = { ...waypoint };
    if (approximatelyEqual(waypoint.speed, previous.defaultSpeed)) {
      nextWaypoint.speed = Number(state.defaultSpeed) || nextWaypoint.speed;
      changed = true;
    }
    if (approximatelyEqual(waypoint.altitude, previous.defaultAltitude, 0.5)) {
      nextWaypoint.altitude = Number(state.defaultAltitude) || nextWaypoint.altitude;
      changed = true;
    }
    if (approximatelyEqual(waypoint.gimbalPitch, previous.defaultGimbalPitch, 0.5)) {
      nextWaypoint.gimbalPitch = Number(state.defaultGimbalPitch) || nextWaypoint.gimbalPitch;
      changed = true;
    }
    return nextWaypoint;
  });

  if (changed) {
    state.waypoints = applyHeadingsFromRoute(state.waypoints);
  }
  return changed;
}

function updateSettingsAndRender() {
  const before = cameraRegenerationState();
  const previousLiveGlobals = liveGlobalFlightDefaults();
  syncStateFromForm();
  setBasemap(state.basemap);
  refreshGlobalCameraUi();
  const after = cameraRegenerationState();
  if (hasGeneratedMission() && before !== after && regenerateCurrentMission()) {
    return;
  }
  refreshWaypointsFromLiveGlobals(previousLiveGlobals);
  persistState();
  render();
}

function applyGlobalFlightToWaypoints() {
  syncStateFromForm();
  if (!state.waypoints.length) {
    return;
  }
  if (!window.confirm("确认把全局飞行参数应用到所有航点吗？")) {
    return;
  }
  state.waypoints = state.waypoints.map((waypoint) => ({
    ...waypoint,
    altitude: state.defaultAltitude,
    speed: state.defaultSpeed,
    gimbalPitch: state.defaultGimbalPitch,
  }));
  state.waypoints = applyHeadingsFromRoute(state.waypoints);
  persistState();
  render();
}

function applyGlobalCameraToWaypoints() {
  syncStateFromForm();
  if (!state.waypoints.length) {
    return;
  }
  if (!window.confirm("确认把全局相机参数应用到所有航点吗？")) {
    return;
  }
  state.waypoints = state.waypoints.map((waypoint) => ({
    ...waypoint,
    photoMode: "inherit",
    photoInterval: defaultPhotoIntervalForMode(state.photoMode),
    photoQuality: "inherit",
    action:
      state.photoMode === "distance"
        ? `按 ${formatNumber(state.intervalDistance, 1)}m 触发，每次 ${triggerShotCountForWaypoint()} 张`
        : state.photoMode === "time"
          ? `按 ${formatNumber(state.intervalSeconds, 1)}s 触发，每次 ${triggerShotCountForWaypoint()} 张`
          : `每航点 ${triggerShotCountForWaypoint()} 张`,
  }));
  persistState();
  render();
}

function startMeasureMode() {
  state.measureMode = true;
  elements.measureStatus.textContent = "点击地图开始测距";
}

function clearMeasure() {
  state.measureMode = false;
  state.measurePoints = [];
  persistState();
  render();
}

function updateSelectedWaypointFromForm() {
  const selected = getSelectedWaypoint();
  if (!selected) {
    return;
  }

  selected.lat = Number(Number(elements.wpLat.value).toFixed(6));
  selected.lng = Number(Number(elements.wpLng.value).toFixed(6));
  selected.altitude = Number(elements.wpAltitude.value) || state.defaultAltitude;
  selected.speed = Number(elements.wpSpeed.value) || state.defaultSpeed;
  selected.heading = normalizeAngle(Number(elements.wpHeading.value) || 0);
  selected.gimbalPitch = Number(elements.wpGimbal.value) || state.defaultGimbalPitch;
  selected.actionType = elements.wpActionType.value;
  selected.photoMode = elements.wpPhotoMode.value;
  selected.photoInterval =
    Number(elements.wpPhotoInterval.value) || defaultPhotoIntervalForMode(selected.photoMode === "inherit" ? state.photoMode : selected.photoMode);
  selected.photoQuality = elements.wpPhotoQuality.value;
  selected.action = elements.wpAction.value.trim();
  persistState();
  render();
  closeWaypointContextMenu();
}

function liveUpdateSelectedWaypointFromForm() {
  const selected = getSelectedWaypoint();
  if (!selected) {
    return;
  }

  const lat = Number(elements.wpLat.value);
  const lng = Number(elements.wpLng.value);
  const altitude = Number(elements.wpAltitude.value);
  const speed = Number(elements.wpSpeed.value);
  const heading = Number(elements.wpHeading.value);
  const gimbalPitch = Number(elements.wpGimbal.value);
  if (Number.isFinite(lat)) {
    selected.lat = Number(lat.toFixed(6));
  }
  if (Number.isFinite(lng)) {
    selected.lng = Number(lng.toFixed(6));
  }
  if (Number.isFinite(altitude)) {
    selected.altitude = altitude;
  }
  if (Number.isFinite(speed)) {
    selected.speed = speed;
  }
  if (Number.isFinite(heading)) {
    selected.heading = normalizeAngle(heading);
  }
  if (Number.isFinite(gimbalPitch)) {
    selected.gimbalPitch = gimbalPitch;
  }
  selected.actionType = elements.wpActionType.value;
  selected.photoMode = elements.wpPhotoMode.value;
  if (Number.isFinite(Number(elements.wpPhotoInterval.value))) {
    selected.photoInterval = Number(elements.wpPhotoInterval.value);
  }
  selected.photoQuality = elements.wpPhotoQuality.value;
  selected.action = elements.wpAction.value.trim();
  persistState(true);
  render();
}

function inheritGlobalCameraForSelectedWaypoint() {
  const selected = getSelectedWaypoint();
  if (!selected) {
    return;
  }
  selected.photoMode = "inherit";
  selected.photoInterval = defaultPhotoIntervalForMode(state.photoMode);
  selected.photoQuality = "inherit";
  persistState();
  render();
}

function removeSelectedWaypoint() {
  const selected = getSelectedWaypoint();
  if (!selected) {
    return;
  }
  if (!window.confirm("确认删除这个航点吗？")) {
    return;
  }
  state.waypoints = state.waypoints.filter((waypoint) => waypoint.id !== selected.id);
  state.selectedWaypointId = state.waypoints[0] ? state.waypoints[0].id : null;
  closeWaypointContextMenu();
  persistState();
  render();
}

function clearRoute() {
  if (!state.waypoints.length) {
    return;
  }
  if (!window.confirm("确认清空整条航线吗？这是高风险操作，当前所有航点都会被移除。")) {
    return;
  }
  state.waypoints = [];
  state.selectedWaypointId = null;
  state.batchSelectedWaypointIds = [];
  state.lastGeneration = {
    generator: "manual",
    mainLineCount: 0,
    areaMeters2: state.lastGeneration.areaMeters2 || currentRegionMetrics().areaMeters2 || 0,
    perimeterMeters: state.lastGeneration.perimeterMeters || currentRegionMetrics().perimeterMeters || 0,
  };
  persistState();
  render();
}

function clearAllData() {
  const hasData =
    state.waypoints.length ||
    state.measurePoints.length ||
    state.region.type ||
    state.homePoint ||
    state.poi ||
    state.batchSelectedWaypointIds.length;
  if (!hasData) {
    return;
  }
  if (!window.confirm("确认全部清空吗？这会移除航线、区域、测距、起飞点、POI 和框选状态。")) {
    return;
  }

  state.waypoints = [];
  state.selectedWaypointId = null;
  state.batchSelectedWaypointIds = [];
  state.measureMode = false;
  state.measurePoints = [];
  state.drawMode = null;
  state.homePoint = null;
  state.poi = null;
  state.region = {
    type: null,
    points: [],
    center: null,
    radius: state.circleRadius,
  };
  state.lastGeneration = {
    generator: "manual",
    mainLineCount: 0,
    areaMeters2: 0,
    perimeterMeters: 0,
  };
  waypointMenuState.open = false;
  boxSelectionState = {
    active: false,
    startLatLng: null,
    startContainerPoint: null,
  };
  mapPointerState.visible = false;
  mapPointerState.containerPoint = null;
  persistState();
  render();
}

function importMission(event) {
  const [file] = event.target.files || [];
  if (!file) {
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const payload = JSON.parse(String(reader.result));
      const merged = payload.state ? payload.state : payload;
      Object.assign(state, merged);
      ensureStateShape();
      applyFormState();
      setBasemap(state.basemap);
      persistState();
      render();
      fitToTask();
    } catch (error) {
      window.alert("这个文件不是有效的 JSON 任务文件。");
      console.error(error);
    }
  };
  reader.readAsText(file, "utf-8");
  event.target.value = "";
}

async function locateToCurrentCity(force = true) {
  elements.locationStatus.textContent = "定位中...";

  const browserLocation = await new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(null);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          label: `浏览器定位 ${position.coords.latitude.toFixed(3)}, ${position.coords.longitude.toFixed(3)}`,
        });
      },
      () => resolve(null),
      {
        enableHighAccuracy: false,
        timeout: 6000,
        maximumAge: 300000,
      },
    );
  });

  if (browserLocation) {
    state.locationLabel = browserLocation.label;
    elements.locationStatus.textContent = state.locationLabel;
    if (force) {
      map.setView([browserLocation.lat, browserLocation.lng], 15);
    }
    persistState();
    return true;
  }

  try {
    const response = await fetch("https://ipwho.is/");
    const data = await response.json();
    if (data && data.success) {
      state.locationLabel = `${data.city || data.region || "未知城市"} / IP 定位`;
      elements.locationStatus.textContent = state.locationLabel;
      if (force) {
        map.setView([data.latitude, data.longitude], 13);
      }
      persistState();
      return true;
    }
  } catch (error) {
    console.warn("IP 定位失败。", error);
  }

  state.locationLabel = "定位失败，使用默认中心";
  elements.locationStatus.textContent = state.locationLabel;
  persistState();
  return false;
}

map.on("mousemove", (event) => {
  mapPointerState = {
    latlng: roundLatLng(event.latlng),
    containerPoint: map.latLngToContainerPoint(event.latlng),
    visible: true,
  };
  renderMapCursor();
  renderPolygonPreview();
});

map.on("mouseout", () => {
  mapPointerState.visible = false;
  mapPointerState.containerPoint = null;
  renderMapCursor();
  renderPolygonPreview();
});

map.on("movestart", () => {
  if (state.waypoints.length > FAST_WAYPOINT_RENDER_THRESHOLD) {
    suspendHeavyMapOverlays = true;
    waypointLayer.clearLayers();
    routeDirectionLayer.clearLayers();
  }
});

map.on("moveend", () => {
  if (suspendHeavyMapOverlays) {
    suspendHeavyMapOverlays = false;
    renderWaypoints();
  }
});

map.on("zoomend", () => {
  renderRouteDirections();
  renderMapCursor();
  renderPolygonPreview();
});

map.on("click", (event) => {
  if (state.drawMode === "home") {
    state.drawMode = null;
    setHomePointFromPoint(event.latlng);
    return;
  }

  if (state.drawMode === "poi") {
    state.drawMode = null;
    setPoiFromPoint(event.latlng);
    drawStatusText(`POI 已设置为 ${state.poiLabel || "目标中心"}`);
    return;
  }

  if (state.drawMode === "polygon") {
    state.region.type = "polygon";
    const snappedClosePoint = polygonClosureTarget(event.latlng);
    if (snappedClosePoint) {
      finishPolygonDrawing();
      return;
    }
    state.region.points.push(roundLatLng(event.latlng));
    drawStatusText(`已添加 ${state.region.points.length} 个顶点，继续落点或拖回起点附近自动闭合`);
    persistState();
    renderRegion();
    return;
  }

  if (state.drawMode === "polygon-closed") {
    const edgeIndex = closestPolygonEdgeIndex(event.latlng);
    if (edgeIndex >= 0) {
      insertPolygonPoint(edgeIndex, event.latlng);
      return;
    }
  }

  if (state.drawMode === "circle-center") {
    state.region.type = "circle";
    state.region.center = {
      lat: Number(event.latlng.lat.toFixed(6)),
      lng: Number(event.latlng.lng.toFixed(6)),
    };
    state.region.radius = state.circleRadius;
    state.drawMode = "circle-radius";
    drawStatusText("已记录圆心，再点一次确定半径");
    persistState();
    renderRegion();
    return;
  }

  if (state.drawMode === "circle-radius" && state.region.center) {
    state.region.radius = Math.round(haversineMeters(state.region.center, event.latlng));
    elements.circleRadius.value = String(state.region.radius);
    state.circleRadius = state.region.radius;
    state.drawMode = null;
    const metrics = currentRegionMetrics();
    state.lastGeneration.areaMeters2 = metrics.areaMeters2;
    state.lastGeneration.perimeterMeters = metrics.perimeterMeters;
    drawStatusText(`圆形区域已完成，半径 ${state.region.radius} m`);
    persistState();
    render();
    return;
  }

  if (state.measureMode) {
    state.measurePoints.push({
      lat: Number(event.latlng.lat.toFixed(6)),
      lng: Number(event.latlng.lng.toFixed(6)),
    });
    persistState();
    renderMeasure();
    return;
  }

  const waypoint = makeWaypoint(event.latlng, { action: "手动新增航点" });
  state.waypoints.push(waypoint);
  state.selectedWaypointId = waypoint.id;
  persistState();
  render();
});

document.getElementById("locate-map").addEventListener("click", () => {
  locateToCurrentCity(true);
});
elements.centerLatestWaypoint.addEventListener("click", centerOnLatestWaypoint);
document.getElementById("undo-action").addEventListener("click", undoHistory);
document.getElementById("redo-action").addEventListener("click", redoHistory);
document.getElementById("start-home-point").addEventListener("click", startHomePointPlacement);
document.getElementById("use-map-center-home").addEventListener("click", useMapCenterAsHomePoint);
document.getElementById("clear-home-point").addEventListener("click", clearHomePoint);
document.getElementById("start-poi").addEventListener("click", startPoiPlacement);
document.getElementById("clear-poi").addEventListener("click", clearPoi);
document.getElementById("use-region-center-as-poi").addEventListener("click", useRegionCenterAsPoi);
document.getElementById("apply-poi-lock").addEventListener("click", applyPoiLockToWaypoints);
document.getElementById("start-measure").addEventListener("click", startMeasureMode);
document.getElementById("clear-measure").addEventListener("click", clearMeasure);
document.getElementById("start-polygon").addEventListener("click", startPolygonDrawing);
elements.undoPolygonPoint.addEventListener("click", undoLastPolygonPoint);
document.getElementById("finish-polygon").addEventListener("click", finishPolygonDrawing);
document.getElementById("start-circle").addEventListener("click", startCircleDrawing);
document.getElementById("clear-region").addEventListener("click", clearRegionWithConfirm);
document.getElementById("generate-survey").addEventListener("click", generateSurveyMission);
document.getElementById("generate-corridor").addEventListener("click", generateCorridorMission);
document.getElementById("generate-orbit").addEventListener("click", generateOrbitMission);
document.getElementById("generate-demo").addEventListener("click", generateDemoMission);
document.getElementById("fit-route").addEventListener("click", fitToTask);
document.getElementById("apply-global-flight").addEventListener("click", applyGlobalFlightToWaypoints);
document.getElementById("apply-global-camera").addEventListener("click", applyGlobalCameraToWaypoints);
document.getElementById("update-waypoint").addEventListener("click", updateSelectedWaypointFromForm);
document.getElementById("delete-waypoint").addEventListener("click", removeSelectedWaypoint);
elements.inheritGlobalCamera.addEventListener("click", inheritGlobalCameraForSelectedWaypoint);
elements.openWaypointMenu.addEventListener("click", openWaypointContextMenuForSelection);
elements.closeWaypointMenu.addEventListener("click", closeWaypointContextMenu);
document.getElementById("clear-route").addEventListener("click", clearRoute);
document.getElementById("export-json").addEventListener("click", exportMissionJson);
document.getElementById("export-csv").addEventListener("click", exportMissionCsv);
document.getElementById("export-kml").addEventListener("click", exportMissionKml);
document.getElementById("export-report").addEventListener("click", exportMissionReportHtml);
document.getElementById("export-dji-kmz").addEventListener("click", () => {
  exportDjiWpmlKmz().catch((error) => {
    console.error(error);
    window.alert("导出 DJI WPML KMZ 失败。");
  });
});
elements.exportDjiFlyBundle.addEventListener("click", () => {
  exportDjiFlyTransferBundle().catch((error) => {
    console.error(error);
    window.alert("导出 DJI Fly 替换包失败。");
  });
});
document.getElementById("export-segments").addEventListener("click", exportSegmentedMissions);
elements.pruneWaypoints.addEventListener("click", pruneRedundantWaypoints);
elements.clearAll.addEventListener("click", clearAllData);
document.getElementById("save-to-library").addEventListener("click", saveCurrentMissionToLibrary);

elements.missionLibrary.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  const card = event.target.closest("[data-mission-id]");
  if (!button || !card) {
    return;
  }

  const { action } = button.dataset;
  const { missionId } = card.dataset;
  if (action === "load") {
    loadMissionFromLibrary(missionId);
    return;
  }
  if (action === "export") {
    exportMissionFromLibrary(missionId);
    return;
  }
  if (action === "delete") {
    deleteMissionFromLibrary(missionId);
  }
});

[
  elements.missionName,
  elements.basemapSelect,
  elements.batteryProfile,
  elements.standardFlightMinutes,
  elements.plusFlightMinutes,
  elements.safeWindowRatio,
  elements.defaultAltitude,
  elements.defaultSpeed,
  elements.defaultGimbalPitch,
  elements.flyToWaylineMode,
  elements.exitOnRcLost,
  elements.executeRcLostAction,
  elements.takeoffSecurityHeight,
  elements.globalTransitionSpeed,
  elements.headingPathMode,
  elements.routeAngle,
  elements.completionAction,
  elements.cameraModel,
  elements.photoMode,
  elements.intervalSeconds,
  elements.intervalDistance,
  elements.burstCount,
  elements.imageQuality,
  elements.forwardOverlap,
  elements.sideOverlap,
  elements.maxWaypoints,
  elements.minWaypoints,
  elements.surveyPattern,
  elements.circleRadius,
  elements.buildingHeight,
  elements.buildingDensity,
  elements.buildingStandoff,
  elements.corridorWidth,
  elements.poiAltitude,
  elements.poiLabel,
].forEach((element) => {
  element.addEventListener("input", updateSettingsAndRender);
  element.addEventListener("change", updateSettingsAndRender);
});

[elements.crosshatchEnabled, elements.hideVertices, elements.fiveWayMode, elements.useStraightLine].forEach((element) => {
  element.addEventListener("change", updateSettingsAndRender);
});

elements.importJson.addEventListener("change", importMission);

[
  elements.wpLat,
  elements.wpLng,
  elements.wpAltitude,
  elements.wpSpeed,
  elements.wpHeading,
  elements.wpGimbal,
  elements.wpActionType,
  elements.wpPhotoMode,
  elements.wpPhotoInterval,
  elements.wpPhotoQuality,
  elements.wpAction,
].forEach((element) => {
  element.addEventListener("input", () => {
    refreshWaypointCameraUi();
    liveUpdateSelectedWaypointFromForm();
  });
  element.addEventListener("change", () => {
    refreshWaypointCameraUi();
    liveUpdateSelectedWaypointFromForm();
  });
});

elements.waypointMenu.addEventListener("click", (event) => {
  event.stopPropagation();
});

document.addEventListener("click", (event) => {
  if (!waypointMenuState.open) {
    return;
  }
  if (elements.waypointMenu.contains(event.target) || event.target.closest(".leaflet-marker-icon")) {
    return;
  }
  closeWaypointContextMenu();
});

map.getContainer().addEventListener("contextmenu", (event) => {
  event.preventDefault();
});

document.addEventListener("keydown", (event) => {
  const target = event.target;
  const inEditableContext =
    target &&
    (target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

  if (inEditableContext) {
    return;
  }

  const modifier = event.metaKey || event.ctrlKey;
  if (!modifier || event.altKey) {
    return;
  }

  const key = event.key.toLowerCase();
  if (key === "escape" && waypointMenuState.open) {
    event.preventDefault();
    closeWaypointContextMenu();
  } else if (key === "z" && ["polygon", "polygon-closed"].includes(state.drawMode) && state.region.points.length) {
    event.preventDefault();
    undoLastPolygonPoint();
  } else if (key === "z") {
    event.preventDefault();
    if (event.shiftKey) {
      redoHistory();
    } else {
      undoHistory();
    }
  } else if (key === "y") {
    event.preventDefault();
    redoHistory();
  }
});

async function initialize() {
  const restored = loadPersistedState();
  loadMissionLibrary();
  applyFormState();
  syncStateFromForm();
  setBasemap(state.basemap);

  if (!restored) {
    map.setView([DEFAULT_CENTER.lat, DEFAULT_CENTER.lng], DEFAULT_ZOOM);
    render();
    return;
  }

  render();
  if (state.waypoints.length || currentRegionBoundary().length) {
    fitToTask();
  } else {
    map.setView([DEFAULT_CENTER.lat, DEFAULT_CENTER.lng], DEFAULT_ZOOM);
  }
}

initialize();
