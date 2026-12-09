import { toPng } from 'html-to-image';

/**
 * 將整個戰情評估面板（含 3D 地圖與完整表格）匯出為高解析度 PNG 圖片
 * 由於 WebGL Canvas 偶爾在 SVG foreignObject 擷取時出現空白，
 * 這裡會在擷取前暫時將 MapLibre WebGL Canvas 轉為 <img> 覆蓋層，擷取完成後立即復原。
 */
export async function exportDashboardToPng(
  targetElement: HTMLElement,
  filename: string,
  mapCanvasProvider?: () => string | null
): Promise<void> {
  let tempImg: HTMLImageElement | null = null;
  let canvasParent: HTMLElement | null = null;

  try {
    // 1. 嘗試把 3D WebGL 地圖擷取為靜態 dataURL，確保 100% 完整出現在匯出圖中
    const mapDataUrl = mapCanvasProvider?.();
    const mapContainer = targetElement.querySelector('[data-map-canvas-container="true"]') as HTMLElement | null;

    if (mapDataUrl && mapContainer) {
      tempImg = document.createElement('img');
      tempImg.src = mapDataUrl;
      tempImg.alt = '3D Coastline Map Snapshot';
      tempImg.style.position = 'absolute';
      tempImg.style.inset = '0';
      tempImg.style.width = '100%';
      tempImg.style.height = '100%';
      tempImg.style.objectFit = 'cover';
      tempImg.style.zIndex = '5';
      tempImg.style.pointerEvents = 'none';
      canvasParent = mapContainer;
      canvasParent.appendChild(tempImg);

      // 等待圖片解碼完成
      await new Promise((resolve) => {
        if (!tempImg || tempImg.complete) return resolve(true);
        tempImg.onload = () => resolve(true);
        tempImg.onerror = () => resolve(true);
      });
    }

    // 2. 使用 html-to-image 產生 2x 高解析度 PNG（過濾掉標記為 data-export-ignore 的控制按鈕）
    const dataUrl = await toPng(targetElement, {
      cacheBust: true,
      pixelRatio: 2,
      backgroundColor: '#060b14',
      filter: (node) => {
        if (node instanceof HTMLElement && node.dataset.exportIgnore === 'true') {
          return false;
        }
        return true;
      }
    });

    // 3. 觸發瀏覽器下載
    const link = document.createElement('a');
    link.download = filename;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    if (tempImg && canvasParent && canvasParent.contains(tempImg)) {
      canvasParent.removeChild(tempImg);
    }
  }
}
