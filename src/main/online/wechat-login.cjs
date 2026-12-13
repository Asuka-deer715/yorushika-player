// 微信轮询可能返回 JSON 或 JavaScript 赋值文本；仅提取状态和授权码，绝不执行响应。
function parseWechatPoll(body) {
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch {
      const status = /(?:window\.)?wx_errcode\s*=\s*(\d+)/.exec(body);
      const code = /(?:window\.)?wx_code\s*=\s*['"]([A-Za-z0-9_-]{1,512})['"]/.exec(body);
      body = {wx_errcode:status?.[1],wx_code:code?.[1]};
    }
  }
  const status = Number(body?.wx_errcode ?? body?.errcode);
  const code = body?.wx_code;
  return {status,code:typeof code==='string' && /^[A-Za-z0-9_-]{1,512}$/.test(code) ? code : ''};
}
function wechatQr(body) {
  const uuid = body?.uuid;
  const data = body?.qrcode?.qrcodebase64;
  if (typeof uuid !== 'string' || !/^[A-Za-z0-9_=-]{1,200}$/.test(uuid) || typeof data !== 'string' || data.length > 500000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) throw Error('无法生成微信二维码，请稍后重试');
  const type = data.startsWith('/9j/') ? 'jpeg' : data.startsWith('iVBORw0KGgo') ? 'png' : '';
  if (!type) throw Error('微信二维码格式不受支持');
  return {uuid,image:`data:image/${type};base64,${data}`};
}
module.exports = {parseWechatPoll,wechatQr};
