import type {Territory} from './atlas';
import type {MapRoute} from './routes';

export const overlays=[
  {id:'standard',name:'Standard map',icon:'map'},
  {id:'political',name:'Political borders',icon:'crown'},
  {id:'faction',name:'Faction influence',icon:'users'},
  {id:'trade',name:'Trade routes',icon:'route'},
  {id:'danger',name:'Dangerous regions',icon:'triangle-alert'},
  {id:'history',name:'Historical territories',icon:'history'}
] as const;
export type Overlay=typeof overlays[number]['id'];
export type TerritoryOverlay=Exclude<Overlay,'standard'|'trade'>;
export const territoryOverlays=overlays.filter(o=>o.id!=='standard'&&o.id!=='trade');

// Views change what is drawn. They never edit the hidden flags or the road network.
export function showsTerritory(t:Territory,view:Overlay='standard'){
  if(view==='standard')return t.overlay!=='history';
  if(t.overlay)return t.overlay===view;
  if(view==='faction')return !!t.owner;
  if(view==='danger')return t.danger==='risky'||t.danger==='deadly';
  return view==='political';
}
export function showsRoute(r:MapRoute,view:Overlay='standard'){
  return view==='standard'||view==='trade'&&!!r.trade;
}
