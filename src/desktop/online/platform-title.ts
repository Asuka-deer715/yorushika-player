/** 限定常见日文汉字简体写法，用于同一已知发行内的精确比较，不做编辑距离模糊匹配。 */
const pairs='詩诗書书畫画紛纷盜盗夢梦聲声愛爱風风雲云時时間间遠远見见聞闻葉叶涙泪後后會会體体國国靴靴曇昙貴贵無无長长話话楽乐與与終终願愿憂忧燦灿';
const chars=new Map(Array.from({length:pairs.length/2},(_,i)=>[pairs[i*2],pairs[i*2+1]]));
export const platformTitleKey=(value:string)=>Array.from(value.normalize('NFKC')).map(c=>chars.get(c)??c).join('').toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
