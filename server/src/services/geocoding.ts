import type { ShippingAddress } from '../schemas.js';
import type { Coordinates } from './distance.js';

export interface Geocoder {
  geocode(address: ShippingAddress): Promise<Coordinates>;
}

function formatAddress(address: ShippingAddress): string {
  return [address.line1, address.city, address.postalCode, address.country].join(', ');
}

/**
 * Stand-in for a third-party geocoding API. Returns coordinates for a handful of known cities
 * and falls back to a stable hash-derived point so any address resolves deterministically. A
 * real provider would implement the same Geocoder interface.
 */
export class MockGeocoder implements Geocoder {
  private static readonly cities: Record<string, Coordinates> = {
    'new york': { latitude: 40.7128, longitude: -74.006 },
    chicago: { latitude: 41.8781, longitude: -87.6298 },
    'los angeles': { latitude: 34.0522, longitude: -118.2437 },
    boston: { latitude: 42.3601, longitude: -71.0589 },
    'san francisco': { latitude: 37.7749, longitude: -122.4194 },
  };

  async geocode(address: ShippingAddress): Promise<Coordinates> {
    const city = address.city.trim().toLowerCase();
    const known = MockGeocoder.cities[city];
    if (known) return known;

    const hash = [...formatAddress(address)].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    return {
      latitude: (hash % 180) - 90,
      longitude: ((hash * 7) % 360) - 180,
    };
  }
}
