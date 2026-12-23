// The modules in examples/, bundled so they can be added from Settings.
import lootManifest from '../../../examples/modules/loot-splitter/module.json?raw';
import lootCode from '../../../examples/modules/loot-splitter/main.js?raw';
import prepManifest from '../../../examples/modules/prep-check/module.json?raw';
import prepCode from '../../../examples/modules/prep-check/main.js?raw';
import {readManifest} from './manifest';

export const EXAMPLES=[[lootManifest,lootCode],[prepManifest,prepCode]].map(([manifest,code])=>{
  const {id,name,description}=readManifest(manifest);
  return {id,name,description,manifest,code};
});
