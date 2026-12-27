/**
 * 瀏覽器端圖卡預覽。與 thunder-card.js 放在同一層，沒有外部相依套件。
 * 一次編碼，一個 Blob URL 同時供預覽與下載使用。
 */
export async function loadThunderCard() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error('請在瀏覽器完成掛載後載入迅雷氣象圖卡。');
  }
  if (!window.ThunderCard) await import('./thunder-card.js');
  const api = window.ThunderCard;
  if (!api || api.version !== '1.0.0' || !api.render || !api.encode || !api.nameFor) {
    throw new Error('圖卡程式版本衝突，請確認只載入一份 thunder-card.js。');
  }
  return api;
}

export function createThunderPreview({image, link, status}) {
  if (image?.tagName !== 'IMG' || link?.tagName !== 'A' || !status) {
    throw new Error('需要專用的 img 預覽圖、a 下載連結與狀態文字元素。');
  }
  let revision = 0;
  let disposed = false;
  let currentUrl = '';
  const disabled = (event) => {
    if (link.getAttribute('aria-disabled') === 'true') event.preventDefault();
  };
  const clean = (message) => {
    link.removeAttribute('href');
    link.removeAttribute('download');
    link.setAttribute('aria-disabled', 'true');
    link.tabIndex = -1;
    image.hidden = true;
    image.removeAttribute('src');
    if (currentUrl) URL.revokeObjectURL(currentUrl);
    currentUrl = '';
    status.textContent = message;
  };
  const reset = (message = '等待氣象資料') => {
    if (disposed) return;
    ++revision;
    clean(message);
  };
  const destroy = () => {
    if (disposed) return;
    reset('');
    disposed = true;
    link.removeEventListener('click', disabled);
  };
  async function update(source, options = {}) {
    if (disposed) throw new Error('圖卡預覽已卸載，請重新建立實例。');
    reset('圖卡產製中…');
    const token = revision;
    const active = () => !disposed && token === revision;
    const view = {...options};
    try {
      const value = typeof source === 'function' ? await source() : source;
      if (!active()) return null;
      if (!value || typeof value !== 'object') throw new Error('尚未取得氣象資料。');
      // 只接收已對應好的純 JSON，避免改動頁面原有的 state 或含敏感欄位的原始回應。
      const data = JSON.parse(JSON.stringify(value, (key, val) => {
        if (typeof val === 'number' && !Number.isFinite(val)) throw new Error(key+' 數字無效');
        return val;
      }));
      const card = await loadThunderCard();
      if (!active()) return null;
      const canvas = await card.render(data, view);
      if (!active()) return null;
      const blob = await card.encode(canvas);
      if (!active()) return null;
      if (!blob?.size || blob.type !== 'image/png') throw new Error('PNG 編碼失敗。');
      const filename = card.nameFor(data, view);
      currentUrl = URL.createObjectURL(blob);
      image.alt = canvas.getAttribute('aria-label') || '每日氣象圖卡';
      image.src = currentUrl;
      if (typeof image.decode === 'function') await image.decode();
      if (!active()) return null;
      image.hidden = false;
      link.href = currentUrl;
      link.download = filename;
      link.tabIndex = 0;
      link.setAttribute('aria-disabled','false');
      const {width, height} = canvas;
      status.textContent = width+' × '+height+' px · PNG';
      return {width,height,filename,blob};
    } catch (error) {
      if (!active()) return null;
      clean('無法產製圖卡。'+(error instanceof Error ? error.message : '請檢查輸入資料。'));
      throw error;
    }
  }
  link.addEventListener('click', disabled);
  reset();
  return Object.freeze({update,reset,destroy});
}

