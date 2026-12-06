/** 合并并发重复读取，同时确保超时后的延迟异常不会触发未处理的 Promise Rejection。 */
class InFlightRequests {
  #pending = new Map();

  run(key, load) {
    if (this.#pending.has(key)) return this.#pending.get(key);
    const work = Promise.resolve().then(load).finally(() => {
      // 已完成的旧请求不得清除登录/登出后创建的新请求
      if (this.#pending.get(key) === work) this.#pending.delete(key);
    });
    this.#pending.set(key, work);
    return work;
  }

  clear(key) {
    this.#pending.delete(key);
  }
}

async function withinDeadline(work, timeoutMs = 12000) {
  let timer;
  // 防止超时先抛出后，后台仍在运行的 work 随后 reject 触发 Node 未捕获异常导致闪退
  const safeWork = Promise.resolve(work);
  safeWork.catch(() => {});
  try {
    return await Promise.race([
      safeWork,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error('平台请求超时，请稍后重试')), timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { InFlightRequests, withinDeadline };
