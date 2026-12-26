export interface Build {
  title:string;
  tag:string;
  /** The commit the rolling "latest" download was built from. Empty for a numbered version. */
  sha:string;
  /** It includes a Windows copy that can replace this one. GitHub gives its checksum. */
  ready:boolean;
}
export const WINDOWS_COPY='Lair-windows-portable.exe';

/** The newest download that may be newer than this build. `includesOurs` settles it for the rolling one. */
export function availableBuild(data:unknown, version:string, built:number, sha:string):Build|undefined {
  if (!Array.isArray(data)) throw Error('Invalid response');
  const local=version.split('.').map(Number);
  const candidates:{build:Build;date:number}[]=[];
  for (const r of data) {
    if (!r || r.draft || !r.assets?.length) continue;
    const date=Date.parse(r.published_at);
    if (!Number.isFinite(date)) continue;
    const ready=r.assets.some((a:{name?:string;digest?:string})=>a.name===WINDOWS_COPY && !!a.digest?.startsWith('sha256:'));
    if (r.tag_name==='latest' && date>built && (!sha || r.target_commitish!==sha)) {
      candidates.push({build:{title:'The build from '+new Date(date).toLocaleDateString(undefined,{day:'numeric',month:'long',year:'numeric'}),tag:'latest',sha:String(r.target_commitish??''),ready},date});
    } else if (!r.prerelease && /^v?\d+\.\d+\.\d+$/.test(r.tag_name)) {
      const parts=String(r.tag_name).replace(/^v/,'').split('.').map(Number);
      const i=parts.findIndex((v,j)=>v!==local[j]);
      if (i>=0 && parts[i]>local[i]) candidates.push({build:{title:'Version '+parts.join('.'),tag:r.tag_name,sha:'',ready},date});
    }
  }
  return candidates.sort((a,b)=>b.date-a.date)[0]?.build;
}

const COMMIT=/^[0-9a-f]{40}$/;
/**
 * A download can be published later and still hold older work, when this copy was built from a newer branch.
 * It is an update only if it has everything this copy has. `compare` gives GitHub's word for how the two relate.
 */
export async function includesOurs(build:Build, sha:string, compare:(from:string,to:string)=>Promise<string>):Promise<boolean> {
  if (!COMMIT.test(sha) || !COMMIT.test(build.sha)) return true;
  return await compare(sha,build.sha)==='ahead';
}

/** "Later" is good for the rest of the day, and only for the build it was said to. */
export function shouldAsk(build:Build|undefined, later:{build:string;at:number}|undefined, now:number):boolean {
  if (!build) return false;
  return !later || later.build!==build.tag+build.sha || new Date(later.at).toDateString()!==new Date(now).toDateString();
}
