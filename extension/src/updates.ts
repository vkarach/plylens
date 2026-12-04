export const xpiName = (version: string) => `plylens-${version}.xpi`;

export function updateManifest(id: string, version: string, baseUrl: string) {
  return { addons: { [id]: { updates: [{ version, update_link: `${baseUrl}/${xpiName(version)}` }] } } };
}
