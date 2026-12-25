
'use strict';
const canonical=value=>String(value??'').normalize('NFKC').trim().toLowerCase().replace(/[。.!！]+$/u,'');
const compact=value=>canonical(value).replace(/[\p{Z}\p{P}]+/gu,'');
/** Artist discovery only: never use these ranks to decide recording identity. */
function artistKeywordRank(name,query){
  const n=canonical(name),q=canonical(query);
  if(!n||!q)return 0;
  if(n===q)return 4;
  if(/(?:\b(?:tribute|cover band|cover artist)|翻唱|致敬|コピーバンド|カバー)\s*$/iu.test(n)&&!/(?:tribute|cover|翻唱|致敬|コピー|カバー)/iu.test(q))return 0;
  const needle=compact(q),hay=compact(n);
  if(!needle||!hay)return 0;
  if(hay===needle)return 4;
  const min=/^[\x00-\x7f]+$/.test(needle)?3:2;
  if([...needle].length<min)return 0;
  return hay.startsWith(needle)?2:hay.includes(needle)?1:0;
}
module.exports={artistKeywordRank};
