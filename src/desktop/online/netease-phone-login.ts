export function phoneLoginError(error:unknown, sending=false):string {
 const message=error instanceof Error?error.message:'';
 const response=message.match(/NE_PHONE_RESPONSE_(NULL|TEXT|OBJECT|EMPTY)_(\d{1,3})/);
 if(response)return `网易云登录响应异常（${response[1]}，状态 ${response[2]}），请稍后重试或使用官网登录。`;
 const networkCode=message.match(/NE_PHONE_NETWORK_(ETIMEDOUT|ECONNABORTED|ECONNRESET|ECONNREFUSED|ENOTFOUND|EAI_AGAIN)\b/);
 if(networkCode)return `连接网易云登录服务失败（${networkCode[1]}），请检查网络或稍后重试。`;
 const platformCode=message.match(/NE_PHONE_PLATFORM_(\d{1,6})(?!\d)/);
 if(platformCode)return `网易云未通过本次登录（错误码 ${platformCode[1]}），请稍后重试或使用官网登录。`;
 const known:Record<string,string>={
  NE_PHONE_NETWORK:'无法连接网易云登录服务，请检查网络后重试。',
  NE_PHONE_PLATFORM:'网易云未通过本次请求；可能需要重新验证或使用其他登录方式。',
  NE_PHONE_SECURITY:'网易云要求额外安全验证，请返回并使用官网登录完成验证。',
  NE_PHONE_NO_SESSION:'网易云未返回有效登录状态，建议使用扫码或官网登录。',
  NE_PHONE_ENCRYPTION:'系统加密不可用，暂时无法安全保存登录状态。',
  NE_PHONE_SAVE:'登录状态保存失败，请检查应用数据目录的写入权限。',
  NE_PHONE_STATUS:'登录状态已保存，但暂时无法确认账号信息，请稍后检查。',
 };
 for(const [code,text] of Object.entries(known))if(message.includes(code))return text;
 return sending?'验证码发送失败，请稍后重试或使用扫码登录。':'登录未完成，请重试或使用扫码、官网登录。';
}
export function showNeteasePhoneLogin(actions:HTMLElement, content:HTMLElement, status:HTMLElement, onDone:()=>void, onCancel:()=>void){
 actions.replaceChildren();content.replaceChildren();status.textContent='使用中国大陆手机号和短信验证码登录';
 const form=document.createElement('form');form.className='source-form netease-phone-form';
 const phone=document.createElement('input');phone.type='tel';phone.inputMode='numeric';phone.autocomplete='tel';phone.placeholder='手机号码';phone.setAttribute('aria-label','手机号码');phone.maxLength=11;
 const captcha=document.createElement('input');captcha.type='text';captcha.inputMode='numeric';captcha.autocomplete='one-time-code';captcha.placeholder='短信验证码';captcha.setAttribute('aria-label','短信验证码');captcha.maxLength=8;
 const send=document.createElement('button');send.type='button';send.className='quiet';send.textContent='获取验证码';
 const login=document.createElement('button');login.type='submit';login.className='primary';login.textContent='登录';
 const cancel=document.createElement('button');cancel.type='button';cancel.className='quiet';cancel.textContent='返回';cancel.onclick=onCancel;
 send.onclick=()=>{if(!/^1\d{10}$/.test(phone.value.trim())){status.textContent='请输入 11 位中国大陆手机号码。';return;}send.disabled=true;status.textContent='正在发送验证码…';void window.netease.sendCaptcha(phone.value.trim()).then(()=>{status.textContent='验证码已发送，请查看短信。';}).catch(error=>{status.textContent=phoneLoginError(error,true);}).finally(()=>{setTimeout(()=>{send.disabled=false;},60000);});};
 form.onsubmit=event=>{event.preventDefault();if(!/^1\d{10}$/.test(phone.value.trim())||!/^\d{4,8}$/.test(captcha.value.trim())){status.textContent='请输入正确的手机号码和短信验证码。';return;}login.disabled=true;status.textContent='正在登录…';void window.netease.loginCaptcha(phone.value.trim(),captcha.value.trim()).then(account=>{captcha.value='';if(account.loggedIn)onDone();else status.textContent='登录状态未确认，请稍后重试。';}).catch(error=>{captcha.value='';status.textContent=phoneLoginError(error);}).finally(()=>{login.disabled=false;});};
 const codeRow=document.createElement('div');codeRow.className='netease-phone-code';codeRow.append(captcha,send);form.append(phone,codeRow,login);content.append(form);actions.append(cancel);
}
