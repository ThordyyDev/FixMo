import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BorderRadius, Colors, Shadows } from '@/constants/theme';
import { Coordinates, TINAGO_CENTER } from '@/services/location';
import { hapticSelection } from '@/utils/haptics';

export interface RouteMetrics {
  distanceMeters: number;
  durationSeconds: number;
}

export interface DirectoryMapPin {
  id: string;
  label: string;
  available: boolean;
  latitude: number;
  longitude: number;
}

export interface TinagoMapViewProps {
  mode: 'picker' | 'tracking' | 'directory';
  height?: number | '100%';
  fullBleed?: boolean;
  style?: StyleProp<ViewStyle>;
  selectedCoords?: Coordinates | null;
  workerCoords?: Coordinates | null;
  workerLabel?: string;
  destinationLabel?: string;
  directoryPins?: DirectoryMapPin[];
  showRecenter?: boolean;
  recenterNonce?: number;
  onSelectCoordinates?: (coords: Coordinates) => void;
  onRouteCalculated?: (metrics: RouteMetrics) => void;
  onSelectDirectoryPin?: (workerId: string) => void;
}

/**
 * 100% Free, Android/iOS Expo Go & Web Reliable Interactive Street Map:
 * - Leaflet (no WebGL/Worker restrictions in Android WebView!)
 * - Carto Voyager clean Move It / Grab-style street tiles (free, no API key)
 * - OSRM road-snapped glowing blue guide trail following real Barangay Tinago streets
 * - Smooth live worker GPS updates via JS bridge without reloading the map
 */
export const TinagoMapView: React.FC<TinagoMapViewProps> = ({
  mode,
  height = 240,
  fullBleed = false,
  style,
  selectedCoords,
  workerCoords,
  workerLabel = 'Worker',
  destinationLabel = 'Your Home',
  directoryPins = [],
  showRecenter,
  recenterNonce,
  onSelectCoordinates,
  onRouteCalculated,
  onSelectDirectoryPin,
}) => {
  const insets = useSafeAreaInsets();
  const webViewRef = useRef<any>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [readyHtml, setReadyHtml] = useState<string | null>(null);
  const shouldShowRecenter =
    showRecenter !== undefined ? showRecenter : mode === 'tracking' || mode === 'directory';

  const [initialCoords] = useState(() => ({
    destLat: selectedCoords?.latitude ?? TINAGO_CENTER.latitude,
    destLng: selectedCoords?.longitude ?? TINAGO_CENTER.longitude,
    workLat: workerCoords?.latitude ?? TINAGO_CENTER.latitude + 0.0014,
    workLng: workerCoords?.longitude ?? TINAGO_CENTER.longitude - 0.0014,
  }));

  const pinsSignature = useMemo(
    () =>
      JSON.stringify(
        directoryPins.map((p) => ({
          id: p.id,
          label: p.label,
          available: p.available,
          latitude: p.latitude,
          longitude: p.longitude,
        }))
      ).replace(/</g, '\\u003c'),
    [directoryPins]
  );

  const html = useMemo(() => {
    const { destLat, destLng, workLat, workLng } = initialCoords;
    const safeWorkerLabelJson = JSON.stringify(workerLabel).replace(/</g, '\\u003c');
    const safeDestLabelJson = JSON.stringify(destinationLabel).replace(/</g, '\\u003c');

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #EEF2F6; font-family: -apple-system, BlinkMacSystemFont, sans-serif; }
    .leaflet-tile-pane { filter: saturate(0.72) contrast(0.95) brightness(1.03); }
    .leaflet-control-attribution { font-size: 8px !important; opacity: 0.65; background: rgba(255,255,255,0.72) !important; }
    @keyframes pulse {
      0% { transform: scale(0.8); opacity: 0.8; }
      100% { transform: scale(2.4); opacity: 0; }
    }
    .worker-pin-wrap { position: relative; width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; }
    .worker-pulse {
      position: absolute; width: 28px; height: 28px; border-radius: 50%;
      background: rgba(37, 99, 235, 0.45); animation: pulse 1.8s ease-out infinite;
    }
    .worker-core {
      position: relative; width: 18px; height: 18px; border-radius: 50%;
      background: #2563EB; border: 3px solid #ffffff;
      box-shadow: 0 2px 10px rgba(37, 99, 235, 0.55);
    }
    .home-core {
      width: 18px; height: 18px; border-radius: 50%;
      background: #12B76A; border: 3px solid #ffffff;
      box-shadow: 0 2px 10px rgba(18, 183, 106, 0.5);
    }
    .picker-pin-wrap { position: relative; width: 32px; height: 42px; display: flex; flex-direction: column; align-items: center; }
    .picker-head {
      width: 28px; height: 28px; border-radius: 50%;
      background: #2563EB; border: 3px solid #ffffff;
      box-shadow: 0 4px 12px rgba(37, 99, 235, 0.45);
      display: flex; align-items: center; justify-content: center;
    }
    .picker-dot { width: 8px; height: 8px; border-radius: 50%; background: #ffffff; }
    .picker-stem { width: 3px; height: 10px; background: #2563EB; border-radius: 2px; margin-top: -2px; }
    .picker-shadow { width: 12px; height: 4px; border-radius: 50%; background: rgba(11,21,40,0.28); margin-top: -1px; }
    .dir-pin {
      display: inline-flex; align-items: center; gap: 5px;
      background: #2563EB; color: #FFFFFF; font-size: 11px; font-weight: 700;
      padding: 4px 10px; border-radius: 999px; white-space: nowrap;
      border: 2px solid #FFFFFF; box-shadow: 0 3px 10px rgba(11, 21, 40, 0.28);
    }
    .dir-pin-muted { background: #667085; }
    .pin-tooltip {
      background: #0B1528 !important; color: #FFFFFF !important;
      border: none !important; border-radius: 999px !important;
      padding: 2px 8px !important; font-size: 10px !important; font-weight: 700 !important;
      box-shadow: 0 2px 6px rgba(0,0,0,0.22) !important;
    }
    .pin-tooltip::before { display: none !important; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const mode = ${JSON.stringify(mode)};
    const directoryPins = ${pinsSignature};
    const destLabelText = ${safeDestLabelJson};
    const workerLabelText = ${safeWorkerLabelJson};

    function escapeHtml(value) {
      return String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function createSafeTooltipNode(text) {
      const span = document.createElement('span');
      span.appendChild(document.createTextNode(String(text == null ? '' : text)));
      return span;
    }

    function postToApp(obj) {
      const msg = JSON.stringify(obj);
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(msg);
      } else if (window.parent) {
        window.parent.postMessage(msg, '*');
      }
    }

    const map = L.map('map', { zoomControl: ${!fullBleed} }).setView([${destLat}, ${destLng}], mode === 'directory' ? 16 : 17);

    // 100% Free OpenStreetMap street tiles (no API key, no billing)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap'
    }).addTo(map);

    if (mode === 'picker') {
      const pickerIcon = L.divIcon({
        className: '',
        html: '<div class="picker-pin-wrap"><div class="picker-head"><div class="picker-dot"></div></div><div class="picker-stem"></div><div class="picker-shadow"></div></div>',
        iconSize: [32, 42],
        iconAnchor: [16, 40]
      });
      const marker = L.marker([${destLat}, ${destLng}], { icon: pickerIcon, draggable: true }).addTo(map);

      map.on('click', function(e) {
        marker.setLatLng(e.latlng);
        postToApp({ type: 'pin', latitude: e.latlng.lat, longitude: e.latlng.lng });
      });

      marker.on('dragend', function(e) {
        const ll = e.target.getLatLng();
        postToApp({ type: 'pin', latitude: ll.lat, longitude: ll.lng });
      });

      window.movePickerPin = function(lat, lng) {
        marker.setLatLng([lat, lng]);
        map.flyTo([lat, lng], 17, { duration: 0.6 });
      };

      window.recenterMap = function() {
        map.flyTo(marker.getLatLng(), 17, { duration: 0.5 });
      };
    } else if (mode === 'directory') {
      const group = [];
      directoryPins.forEach(function(p) {
        const icon = L.divIcon({
          className: '',
          html: '<div class="dir-pin ' + (p.available ? '' : 'dir-pin-muted') + '">● ' + escapeHtml(p.label) + '</div>',
          iconSize: [120, 28],
          iconAnchor: [60, 14]
        });
        const m = L.marker([p.latitude, p.longitude], { icon: icon }).addTo(map);
        m.on('click', function() {
          postToApp({ type: 'directoryPin', workerId: p.id });
        });
        group.push(m);
      });
      if (group.length > 1) {
        map.fitBounds(L.featureGroup(group).getBounds().pad(0.35), { maxZoom: 17 });
      } else if (group.length === 1) {
        map.setView([directoryPins[0].latitude, directoryPins[0].longitude], 16);
      }

      window.recenterMap = function() {
        if (group.length > 1) {
          map.fitBounds(L.featureGroup(group).getBounds().pad(0.35), { maxZoom: 17, animate: true });
        } else if (group.length === 1) {
          map.flyTo([directoryPins[0].latitude, directoryPins[0].longitude], 16, { duration: 0.5 });
        } else {
          map.flyTo([${destLat}, ${destLng}], 16, { duration: 0.5 });
        }
      };
    } else {
      let curDest = [${destLat}, ${destLng}];
      let curWork = [${workLat}, ${workLng}];
      let routeGlow = null;
      let routeLine = null;
      let hasFitInitial = false;

      const homeIcon = L.divIcon({
        className: '',
        html: '<div class="home-core"></div>',
        iconSize: [18, 18],
        iconAnchor: [9, 9]
      });
      const workerIcon = L.divIcon({
        className: '',
        html: '<div class="worker-pin-wrap"><div class="worker-pulse"></div><div class="worker-core"></div></div>',
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      });

      const homeMarker = L.marker(curDest, { icon: homeIcon })
        .addTo(map)
        .bindTooltip(createSafeTooltipNode(destLabelText), { permanent: true, direction: 'top', offset: [0, -10], className: 'pin-tooltip' });

      const workerMarker = L.marker(curWork, { icon: workerIcon })
        .addTo(map)
        .bindTooltip(createSafeTooltipNode(workerLabelText), { permanent: true, direction: 'top', offset: [0, -14], className: 'pin-tooltip' });

      function drawGuideTrail(latLngs) {
        if (routeGlow) map.removeLayer(routeGlow);
        if (routeLine) map.removeLayer(routeLine);
        routeGlow = L.polyline(latLngs, {
          color: '#93C5FD',
          weight: 9,
          opacity: 0.6,
          lineCap: 'round',
          lineJoin: 'round'
        }).addTo(map);
        routeLine = L.polyline(latLngs, {
          color: '#2563EB',
          weight: 4.5,
          opacity: 0.96,
          lineCap: 'round',
          lineJoin: 'round'
        }).addTo(map);
      }

      let routeSeq = 0;
      let activeRouteController = null;

      async function fetchOSRMRoute(from, to) {
        const seq = ++routeSeq;
        if (activeRouteController) {
          try { activeRouteController.abort(); } catch (e) {}
        }
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        activeRouteController = controller;
        const timeoutId = controller ? setTimeout(function() { controller.abort(); }, 8000) : null;

        try {
          const url = 'https://router.project-osrm.org/route/v1/driving/' +
            from[1] + ',' + from[0] + ';' + to[1] + ',' + to[0] +
            '?overview=full&geometries=geojson';
          const res = await fetch(url, controller ? { signal: controller.signal } : undefined);
          if (timeoutId) clearTimeout(timeoutId);
          if (seq !== routeSeq) return;
          if (!res.ok) throw new Error('OSRM error');
          const json = await res.json();
          if (seq !== routeSeq) return;
          const route = json.routes && json.routes[0];
          if (route && route.geometry && route.geometry.coordinates) {
            const coords = route.geometry.coordinates.map(function(c) { return [c[1], c[0]]; });
            drawGuideTrail(coords);
            postToApp({
              type: 'route',
              distanceMeters: Math.round(route.distance || 0),
              durationSeconds: Math.round(route.duration || 0)
            });
            if (!hasFitInitial) {
              hasFitInitial = true;
              map.fitBounds(routeLine.getBounds().pad(0.28), { maxZoom: 17 });
            }
            return;
          }
        } catch (err) {
          if (timeoutId) clearTimeout(timeoutId);
          if (seq !== routeSeq) return;
        }

        if (seq !== routeSeq) return;
        drawGuideTrail([from, to]);
        if (!hasFitInitial) {
          hasFitInitial = true;
          map.fitBounds(L.featureGroup([homeMarker, workerMarker]).getBounds().pad(0.35), { maxZoom: 17 });
        }
      }

      fetchOSRMRoute(curWork, curDest);

      window.updateWorkerPosition = function(lat, lng) {
        curWork = [lat, lng];
        workerMarker.setLatLng(curWork);
        fetchOSRMRoute(curWork, curDest);
      };

      window.recenterMap = function() {
        if (routeLine) {
          map.fitBounds(routeLine.getBounds().pad(0.28), { maxZoom: 17, animate: true });
        } else {
          map.fitBounds(L.featureGroup([homeMarker, workerMarker]).getBounds().pad(0.35), { maxZoom: 17, animate: true });
        }
      };
    }

    window.addEventListener('message', function(evt) {
      try {
        const cmd = typeof evt.data === 'string' ? JSON.parse(evt.data) : evt.data;
        if (cmd && cmd.type === 'movePickerPin' && window.movePickerPin) {
          window.movePickerPin(cmd.latitude, cmd.longitude);
        } else if (cmd && cmd.type === 'updateWorkerPosition' && window.updateWorkerPosition) {
          window.updateWorkerPosition(cmd.latitude, cmd.longitude);
        } else if (cmd && cmd.type === 'recenter' && window.recenterMap) {
          window.recenterMap();
        }
      } catch (e) {}
    });
  </script>
</body>
</html>`;
  }, [mode, fullBleed, workerLabel, destinationLabel, initialCoords, pinsSignature]);

  const isMapReady = readyHtml === html;

  const triggerRecenter = useCallback(() => {
    if (!isMapReady) return;
    if (Platform.OS === 'web') {
      iframeRef.current?.contentWindow?.postMessage({ type: 'recenter' }, '*');
    } else {
      webViewRef.current?.injectJavaScript('window.recenterMap && window.recenterMap(); true;');
    }
  }, [isMapReady]);

  useEffect(() => {
    if (typeof recenterNonce === 'number' && recenterNonce > 0) {
      triggerRecenter();
    }
  }, [recenterNonce, triggerRecenter]);

  useEffect(() => {
    if (!isMapReady || mode !== 'picker' || !selectedCoords) return;
    if (Platform.OS === 'web') {
      iframeRef.current?.contentWindow?.postMessage(
        { type: 'movePickerPin', latitude: selectedCoords.latitude, longitude: selectedCoords.longitude },
        '*'
      );
    } else {
      webViewRef.current?.injectJavaScript(
        `window.movePickerPin && window.movePickerPin(${selectedCoords.latitude}, ${selectedCoords.longitude}); true;`
      );
    }
  }, [isMapReady, mode, selectedCoords]);

  useEffect(() => {
    if (!isMapReady || mode !== 'tracking' || !workerCoords) return;
    if (Platform.OS === 'web') {
      iframeRef.current?.contentWindow?.postMessage(
        { type: 'updateWorkerPosition', latitude: workerCoords.latitude, longitude: workerCoords.longitude },
        '*'
      );
    } else {
      webViewRef.current?.injectJavaScript(
        `window.updateWorkerPosition && window.updateWorkerPosition(${workerCoords.latitude}, ${workerCoords.longitude}); true;`
      );
    }
  }, [isMapReady, mode, workerCoords]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const handler = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      try {
        const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (data?.type === 'pin' && onSelectCoordinates) {
          onSelectCoordinates({ latitude: data.latitude, longitude: data.longitude });
        } else if (data?.type === 'route' && onRouteCalculated) {
          onRouteCalculated({
            distanceMeters: data.distanceMeters,
            durationSeconds: data.durationSeconds,
          });
        } else if (data?.type === 'directoryPin' && data.workerId && onSelectDirectoryPin) {
          onSelectDirectoryPin(data.workerId);
        }
      } catch {
        // ignore
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [onSelectCoordinates, onRouteCalculated, onSelectDirectoryPin]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const data = JSON.parse(event.nativeEvent.data) as {
        type?: string;
        latitude?: number;
        longitude?: number;
        distanceMeters?: number;
        durationSeconds?: number;
        workerId?: string;
      };
      if (
        data.type === 'pin' &&
        typeof data.latitude === 'number' &&
        typeof data.longitude === 'number'
      ) {
        onSelectCoordinates?.({ latitude: data.latitude, longitude: data.longitude });
      } else if (
        data.type === 'route' &&
        typeof data.distanceMeters === 'number' &&
        typeof data.durationSeconds === 'number'
      ) {
        onRouteCalculated?.({
          distanceMeters: data.distanceMeters,
          durationSeconds: data.durationSeconds,
        });
      } else if (data.type === 'directoryPin' && data.workerId) {
        onSelectDirectoryPin?.(data.workerId);
      }
    } catch {
      // ignore malformed messages
    }
  };

  const sizeStyle: ViewStyle = height === '100%' ? styles.fillHeight : { height };

  const recenterButton = shouldShowRecenter ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Recenter map"
      onPress={() => {
        hapticSelection();
        triggerRecenter();
      }}
      hitSlop={8}
      style={({ pressed }) => [
        styles.recenterBtn,
        fullBleed
          ? { top: insets.top + 62, left: 16 }
          : { top: 12, right: 12 },
        pressed && styles.recenterBtnPressed,
      ]}
    >
      <Ionicons name="locate-outline" size={20} color={Colors.textPrimary} />
    </Pressable>
  ) : null;

  if (Platform.OS === 'web') {
    return (
      <View style={[styles.container, fullBleed && styles.fullBleedContainer, sizeStyle, style]}>
        <iframe
          ref={iframeRef}
          title="Barangay Tinago Street Map"
          srcDoc={html}
          onLoad={() => setReadyHtml(html)}
          style={{ width: '100%', height: '100%', border: 0 }}
        />
        {recenterButton}
      </View>
    );
  }

  return (
    <View style={[styles.container, fullBleed && styles.fullBleedContainer, sizeStyle, style]}>
      <WebView
        ref={webViewRef}
        originWhitelist={['*']}
        source={{ html, baseUrl: 'https://fixmo.local' }}
        style={styles.webview}
        onLoadEnd={() => setReadyHtml(html)}
        onMessage={handleMessage}
        javaScriptEnabled
        domStorageEnabled
        mixedContentMode="always"
        scrollEnabled={false}
        nestedScrollEnabled
      />
      {recenterButton}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceMuted,
  },
  fillHeight: {
    flex: 1,
    height: '100%',
  },
  fullBleedContainer: {
    borderRadius: 0,
    borderWidth: 0,
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  recenterBtn: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 15,
    ...Shadows.card,
  },
  recenterBtnPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.94 }],
  },
});
