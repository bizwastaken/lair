import type {WebMember} from './webParty';

/** Whether a player is there on Wayfarer: undefined when they aren't linked, or it doesn't say. */
export const online=(character:string|undefined,party:WebMember[])=>
  character?party.find(m=>m.characterId===character)?.connected:undefined;
