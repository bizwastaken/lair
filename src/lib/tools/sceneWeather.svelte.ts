import type {Weather} from '../../modules/vtt/light';

// The VTT may already be open in a detached window. Its live editor owns the map and Undo.
export const sceneWeather=$state<{next?:{world:string;key:string;weather:Weather}}>({});
