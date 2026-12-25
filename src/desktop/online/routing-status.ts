import type {PlatformAccountStatus} from '../../shared/platform-accounts.js';
import type {SourceId} from './source-routing.js';
export const sourceNames:Record<SourceId,string>={qq:'QQ 音乐',netease:'网易云音乐',kugou:'酷狗音乐'};
/** 状态网络异常不等于退出账号；仅主进程确认仍有会话时允许尝试，实际音频权限仍由取流校验。 */
export function canTryPlatform(status:PlatformAccountStatus):boolean{
 return status.loggedIn===true||(status.hasSession===true&&!!status.statusError);
}
/** 不透传接口原始异常/Cookie，只发布固定、可读的失败分类。 */
export function routingReason(error:unknown):string{
 const text=error instanceof Error?error.message:String(error??'');
 if(/凭证无法读取/.test(text))return '本机登录凭证无法读取，请重新登录';
 if(/加密|encrypted/i.test(text))return '音源格式受限，无法播放完整歌曲';
 if(/播放能力暂不可用/.test(text))return '接口暂不支持取流';
 if(/请求频率受限|HTTP 429/.test(text))return '请求过于频繁';
 if(/音源服务器返回 HTTP 403/.test(text))return '音源服务器拒绝访问';
 if(/音源服务器返回 HTTP/.test(text))return '音源服务器响应异常';
 if(/未通过校验/.test(text))return '音源地址未通过校验';
 if(/属于付费数字专辑/.test(text))return '：此曲属于付费数字专辑，未取得完整音源，请到官方客户端核对播放权益';
 if(/提示需要购买此曲/.test(text))return '：平台提示需要购买此曲或所属专辑，请到官方客户端核对播放权益';
 if(/仅返回试听|仅提供试听/.test(text))return '仅提供试听';
 if(/暂无播放链接|平台未返回完整音源|没有返回可播放音源|平台未返回可播放音频地址/.test(text))return '未返回完整音源';
 if(/会员|版权|权限/.test(text))return '完整音源权限不足';
 if(/登录|会话|账号/.test(text))return '账号会话不可用';
 if(/音源连接失败/.test(text))return '音源连接失败或超时';
 if(/timeout|超时/i.test(text))return '请求超时';
 if(/接口请求失败/.test(text))return '接口请求失败';
 return '接口或网络暂不可用';
}
