export function availableBuild(data:unknown, version:string, built:number, sha:string) {
  if (!Array.isArray(data)) throw Error('Invalid response');
  const local=version.split('.').map(Number);
  const candidates:{title:string;date:number}[]=[];
  for (const r of data) {
    if (!r || r.draft || !r.assets?.length) continue;
    const date=Date.parse(r.published_at);
    if (!Number.isFinite(date)) continue;
    if (r.tag_name==='latest' && date>built && (!sha || r.target_commitish!==sha)) {
      candidates.push({title:'Preview · '+new Date(date).toLocaleDateString(),date});
    } else if (!r.prerelease && /^v?\d+\.\d+\.\d+$/.test(r.tag_name)) {
      const parts=String(r.tag_name).replace(/^v/,'').split('.').map(Number);
      const i=parts.findIndex((v,j)=>v!==local[j]);
      if (i>=0 && parts[i]>local[i]) candidates.push({title:'Version '+parts.join('.'),date});
    }
  }
  return candidates.sort((a,b)=>b.date-a.date)[0]?.title ?? '';
}
