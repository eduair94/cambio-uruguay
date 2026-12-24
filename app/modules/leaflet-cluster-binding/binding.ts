const CLUSTER_FILE = /[\\/]leaflet\.markercluster[\\/]dist[\\/]leaflet\.markercluster-src\.js$/

/**
 * leaflet.markercluster reads the GLOBAL `L` when its file is evaluated, not an import. The map sets
 * `window.L` and then waits for the plugin's chunk over the network; any other script on the page
 * that declares its own `L` in between (minified third-party code does) leaves the plugin extending
 * the wrong object: "L.FeatureGroup is undefined" and a map that never appears
 * (CAMBIO-URUGUAY-BACKEND-13, /alquileres-uruguay). In the bundle it gets the module itself.
 */
export function bindLeafletCluster(
  code: string,
  id: string
): { code: string; map: null } | undefined {
  // Only the file itself: `\0<file>?commonjs-es-import` and its siblings are ES-module proxies the
  // bundler writes, where an added `require` reaches the browser as is and takes every map down.
  if (id.startsWith('\0') || !CLUSTER_FILE.test(id)) return undefined
  // On the first line, so the line numbers of the file stay as published.
  return { code: `var L = require('leaflet'); ${code}`, map: null }
}
