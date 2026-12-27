export type Position = { lat: number; lng: number; accuracy: number };

/** Asks the browser where this phone is; the first time, the browser asks the person to allow it. */
export function currentPosition(): Promise<Position> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("This browser cannot share its location. Open the app in Chrome or Safari."));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy }),
      (error) => reject(new Error(error.code === error.PERMISSION_DENIED
        ? "Location is off. Allow location for this site in your browser settings, then try again."
        : "We could not read your location. Turn on GPS and try again.")),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  });
}
