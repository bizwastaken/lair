import {app} from '../store.svelte';
import {api} from '../api';
import {askName} from '../naming.svelte';
import {pickMapFiles,readMap} from '../mapFile';

export async function createMap(place?:string) {
  const world = app.worldPath, [file] = await pickMapFiles(false);
  // Named before it is read, since reading copies a moving map into the campaign.
  const name = file && await askName({ kind: 'Map', icon: 'map' });
  if (!name || world !== app.worldPath) return;
  const image = (await readMap(file))?.url;
  if (!image || world !== app.worldPath) return;
  try {
    const m = await api.saveMap({ name, image });
    app.go({ name: 'map', id: m.id,place });
  } catch {app.notify('Could not save the map. Check available storage.','error')}
}
