import {app} from '../../lib/store.svelte';
import {groundOf,groundPath} from './grounds';
/** Where a battlemap's picture is, whether it is the DM's own or a ground that comes with the app. */
export function mapPicture(image?:string|null){
  const kind=groundOf(image??undefined);
  return kind?groundPath(kind,location.href):app.asset(image);
}
