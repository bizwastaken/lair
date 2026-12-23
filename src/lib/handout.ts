import {calloutKind} from './callouts';

/**
 * What players get from a `> [!handout] Title` callout: its own title and its text without the quote marks.
 * The word "Handout" on its own is only our label, so it isn't a title.
 */
export function handoutOf(callout:string):{title:string;body:string}|undefined{
  const [head,...rest]=callout.replaceAll('\r\n','\n').split('\n');
  const m=/^> ?\[!([\w-]+)\][+-]? ?(.*)$/.exec(head);
  if(!m||calloutKind(m[1])!=='handout')return;
  const title=m[2].replace(/%%.*?%%/g,'').trim();
  return {title:/^handout$/i.test(title)?'':title,body:rest.map(l=>l.replace(/^> ?/,'')).join('\n').trim()};
}
