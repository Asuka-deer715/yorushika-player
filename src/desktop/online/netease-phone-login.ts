export function showNeteasePhoneLogin(actions:HTMLElement, content:HTMLElement, status:HTMLElement, onDone:()=>void, onCancel:()=>void){
 actions.replaceChildren();content.replaceChildren();status.textContent='使用中国大陆手机号和短信验证码登录';
 const form=document.createElement('form');form.className='source-form netease-phone-form';
 const phone=document.createElement('input');phone.type='tel';phone.inputMode='numeric';phone.autocomplete='tel';phone.placeholder='手机号码';phone.setAttribute('aria-label','手机号码');phone.maxLength=11;
 const captcha=document.createElement('input');captcha.type='text';captcha.inputMode='numeric';captcha.autocomplete='one-time-code';captcha.placeholder='短信验证码';captcha.setAttribute('aria-label','短信验证码');captcha.maxLength=8;
 const send=document.createElement('button');send.type='button';send.className='quiet';send.textContent='获取验证码';
 const login=document.createElement('button');login.type='submit';login.className='primary';login.textContent='登录';
 const cancel=document.createElement('button');cancel.type='button';cancel.className='quiet';cancel.textContent='返回';cancel.onclick=onCancel;
 send.onclick=()=>{if(!/^1\d{10}$/.test(phone.value.trim())){status.textContent='请输入 11 位中国大陆手机号码。';return;}send.disabled=true;status.textContent='正在发送验证码…';void window.netease.sendCaptcha(phone.value.trim()).then(()=>{status.textContent='验证码已发送，请查看短信。';}).catch(()=>{status.textContent='发送失败，请稍后重试；平台可能要求额外验证。';}).finally(()=>{setTimeout(()=>{send.disabled=false;},60000);});};
 form.onsubmit=event=>{event.preventDefault();if(!/^1\d{10}$/.test(phone.value.trim())||!/^\d{4,8}$/.test(captcha.value.trim())){status.textContent='请输入正确的手机号码和短信验证码。';return;}login.disabled=true;status.textContent='正在登录…';void window.netease.loginCaptcha(phone.value.trim(),captcha.value.trim()).then(account=>{captcha.value='';if(account.loggedIn)onDone();else status.textContent='登录状态未确认，请稍后重试。';}).catch(()=>{captcha.value='';status.textContent='登录失败：验证码可能有误，或平台要求额外验证。';}).finally(()=>{login.disabled=false;});};
 const codeRow=document.createElement('div');codeRow.className='netease-phone-code';codeRow.append(captcha,send);form.append(phone,codeRow,login);content.append(form);actions.append(cancel);
}
