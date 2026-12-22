/** Release-level availability, separate from stored themes, artwork and timing data. */
export const communityHubRelease = Object.freeze({ enabled: false, plannedVersion: '0.1.9' });
export function availableReleaseRoute(route: string): string {
  return route === 'theme-hub' && !communityHubRelease.enabled ? 'home' : route;
}
export function isReleaseRouteAvailable(route: string): boolean {
  return availableReleaseRoute(route) === route;
}
