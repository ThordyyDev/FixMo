import { Platform } from 'react-native';
import * as Location from 'expo-location';
import { supabase } from './supabase';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface TinagoPurokPin {
  id: string;
  zone: string;
  landmark: string;
  latitude: number;
  longitude: number;
  mapXPercent: number;
  mapYPercent: number;
}

/**
 * Barangay Tinago, Cebu City center coordinates & Purok 1-4 landmark anchors.
 */
export const TINAGO_CENTER: Coordinates = {
  latitude: 10.2983,
  longitude: 123.9056,
};

export const TINAGO_PUROK_PINS: TinagoPurokPin[] = [
  {
    id: 'purok-1',
    zone: 'Purok 1',
    landmark: 'Near Tinago Elementary School, Barangay Tinago',
    latitude: 10.2994,
    longitude: 123.9044,
    mapXPercent: 24,
    mapYPercent: 26,
  },
  {
    id: 'purok-2',
    zone: 'Purok 2',
    landmark: 'Lopez Jaena St., Purok 2, Barangay Tinago',
    latitude: 10.2986,
    longitude: 123.9061,
    mapXPercent: 58,
    mapYPercent: 45,
  },
  {
    id: 'purok-3',
    zone: 'Purok 3',
    landmark: 'Near Barangay Tinago Hall, Cebu City',
    latitude: 10.2974,
    longitude: 123.9049,
    mapXPercent: 30,
    mapYPercent: 66,
  },
  {
    id: 'purok-4',
    zone: 'Purok 4',
    landmark: 'M.J. Cuenco Ave. Side, Purok 4, Barangay Tinago',
    latitude: 10.2971,
    longitude: 123.9068,
    mapXPercent: 72,
    mapYPercent: 72,
  },
];

/**
 * Checks whether foreground location permission is already granted without
 * prompting the user. On web, returns true when navigator.geolocation exists.
 */
export const hasForegroundLocationPermission = async (): Promise<boolean> => {
  if (Platform.OS === 'web') {
    return typeof navigator !== 'undefined' && Boolean(navigator.geolocation);
  }
  try {
    const { status } = await Location.getForegroundPermissionsAsync();
    return status === 'granted';
  } catch {
    return false;
  }
};

/**
 * Requests foreground location permission and returns the device's current GPS coordinates.
 */
export const requestCurrentCoordinates = async (): Promise<{
  coords: Coordinates | null;
  error: string | null;
}> => {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      return {
        coords: null,
        error: 'Location permission was denied. You can still pin your Purok manually.',
      };
    }

    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });

    return {
      coords: {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      },
      error: null,
    };
  } catch {
    return {
      coords: null,
      error: 'Unable to fetch GPS right now. Tap anywhere on the map to drop your pin.',
    };
  }
};

/**
 * Converts GPS coordinates into a human-readable street address using
 * Expo's native reverse geocoder (or OpenStreetMap Nominatim fallback).
 */
export const reverseGeocodeAddress = async (coords: Coordinates): Promise<string> => {
  try {
    const results = await Location.reverseGeocodeAsync({
      latitude: coords.latitude,
      longitude: coords.longitude,
    });
    if (results && results.length > 0) {
      const place = results[0];
      const parts = [
        place.streetNumber ? `${place.streetNumber} ${place.street || ''}`.trim() : place.street,
        place.district || place.subregion || place.name,
        place.city || 'Cebu City',
      ].filter((p): p is string => Boolean(p && p.trim()));

      if (parts.length > 0) {
        // Deduplicate adjacent identical parts
        const unique = Array.from(new Set(parts));
        return unique.join(', ');
      }
    }
  } catch {
    // Fallback to OpenStreetMap Nominatim (free, no key)
  }

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${coords.latitude}&lon=${coords.longitude}&zoom=18`,
      {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'FixMo-BarangayTinago/1.0',
        },
      }
    );
    if (res.ok) {
      const json = (await res.json()) as {
        display_name?: string;
        address?: {
          road?: string;
          suburb?: string;
          neighbourhood?: string;
          city?: string;
        };
      };
      const addr = json.address;
      if (addr) {
        const parts = [
          addr.road,
          addr.neighbourhood || addr.suburb,
          addr.city || 'Cebu City',
        ].filter((p): p is string => Boolean(p));
        if (parts.length > 0) return parts.join(', ');
      }
      if (json.display_name) {
        return json.display_name.split(',').slice(0, 3).join(',').trim();
      }
    }
  } catch {
    // non-fatal
  }

  return `Pinned Location (${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}), Barangay Tinago`;
};

/**
 * Calculates distance in kilometers between two GPS points using the Haversine formula.
 */
export const calculateDistanceKm = (a: Coordinates, b: Coordinates): number => {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);

  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
};

/**
 * Formats distance in meters (< 1 km) or kilometers (>= 1 km).
 */
export const formatDistanceLabel = (distanceKm: number): string => {
  if (distanceKm < 1) {
    const meters = Math.max(50, Math.round((distanceKm * 1000) / 10) * 10);
    return `${meters} m away`;
  }
  return `${distanceKm.toFixed(1)} km away`;
};

/**
 * Estimates walking/motorcycle arrival time inside Barangay Tinago (min 2 mins).
 */
export const estimateArrivalMinutes = (distanceKm: number): number => {
  // ~15 km/h average urban barangay street speed
  const mins = Math.round((distanceKm / 15) * 60);
  return Math.max(2, Math.min(mins, 45));
};

/**
 * Infers approximate coordinates from a Barangay Tinago text address when GPS wasn't saved.
 */
export const resolveFallbackTinagoCoords = (address?: string | null): Coordinates => {
  const lower = (address || '').toLowerCase();
  if (lower.includes('purok 1') || lower.includes('elem')) {
    return { latitude: TINAGO_PUROK_PINS[0].latitude, longitude: TINAGO_PUROK_PINS[0].longitude };
  }
  if (lower.includes('purok 2') || lower.includes('lopez')) {
    return { latitude: TINAGO_PUROK_PINS[1].latitude, longitude: TINAGO_PUROK_PINS[1].longitude };
  }
  if (lower.includes('purok 3') || lower.includes('hall')) {
    return { latitude: TINAGO_PUROK_PINS[2].latitude, longitude: TINAGO_PUROK_PINS[2].longitude };
  }
  if (lower.includes('purok 4') || lower.includes('cuenco')) {
    return { latitude: TINAGO_PUROK_PINS[3].latitude, longitude: TINAGO_PUROK_PINS[3].longitude };
  }
  return TINAGO_CENTER;
};

/**
 * Updates the worker's live GPS coordinates on an active 'on_the_way' service request.
 */
export const updateWorkerLiveLocation = async (
  requestId: string,
  coords: Coordinates,
  workerId?: string
): Promise<void> => {
  if (!requestId) return;
  try {
    let query = supabase
      .from('service_requests')
      .update({
        worker_latitude: coords.latitude,
        worker_longitude: coords.longitude,
        worker_location_updated_at: new Date().toISOString(),
      })
      .eq('id', requestId);

    if (workerId) {
      query = query.eq('worker_id', workerId);
    }

    await query;
  } catch {
    // non-fatal
  }
};

let requestSubSeq = 0;

/**
 * Subscribes to live status & worker GPS coordinate updates on a specific service_request.
 */
export const subscribeToRequestUpdates = (
  requestId: string,
  onUpdate: (partial: {
    status?: string;
    worker_latitude?: number | null;
    worker_longitude?: number | null;
    worker_location_updated_at?: string | null;
  }) => void
): (() => void) => {
  const channel = supabase
    .channel(`fixmo-request-live-${requestId}-${++requestSubSeq}`)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'service_requests',
        filter: `id=eq.${requestId}`,
      },
      (payload) => {
        if (payload.new) {
          onUpdate(payload.new as any);
        }
      }
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
};
