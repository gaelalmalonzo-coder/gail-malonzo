import type { PosOrder } from '../types/pos';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function formatPeso(value: number): string {
  return `₱${value.toLocaleString('en-PH', {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDateTime(ms: number): string {
  return new Date(ms).toLocaleString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export async function generateReceiptPng(
  order: PosOrder,
  storeBranch = 'Bagong Silangan'
): Promise<string> {
  const width = 760;
  const padding = 44;
  const rowHeight = 76;
  const headerHeight = 325;
  const metaHeight = 148 + (order.customerName ? 28 : 0) + (order.deliveryNote ? 28 : 0) + (order.notes ? 28 : 0);
  const itemsHeight = order.items.length * rowHeight + 24;
  const summaryHeight = 225 + (order.discount > 0 ? 32 : 0) + (order.paymentMethod === 'cash' ? 64 : 0);
  const footerHeight = 110;
  const height = headerHeight + metaHeight + itemsHeight + summaryHeight + footerHeight;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas context');
  }

  // Background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Subtle top crimson stripe
  ctx.fillStyle = '#C81E1E';
  ctx.fillRect(0, 0, width, 10);

  // Load logo & item thumbnails in parallel
  const [logoImg, ...itemImgs] = await Promise.all([
    loadImage('/assets/menu/logo_bagong_silangan.jpg'),
    ...order.items.map((item) => loadImage(item.image)),
  ]);

  let y = 36;

  // Store Logo Picture
  if (logoImg) {
    const logoW = 280;
    const logoH = 186;
    const logoX = (width - logoW) / 2;
    ctx.save();
    drawRoundedRect(ctx, logoX, y, logoW, logoH, 16);
    ctx.clip();
    ctx.drawImage(logoImg, logoX, y, logoW, logoH);
    ctx.restore();
    y += logoH + 18;
  } else {
    ctx.fillStyle = '#C81E1E';
    ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PEPPER SPOT', width / 2, y + 40);
    y += 70;
  }

  // Store title & branch
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Pepper Spot', width / 2, y + 20);
  y += 32;

  ctx.fillStyle = '#475569';
  ctx.font = '500 16px "DM Sans", sans-serif';
  ctx.fillText(`${storeBranch} · Official Store Receipt`, width / 2, y + 16);
  y += 38;

  // Divider
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padding, y);
  ctx.lineTo(width - padding, y);
  ctx.stroke();
  y += 28;

  // Meta block
  const drawMetaRow = (label: string, value: string) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748B';
    ctx.font = '500 16px "DM Sans", sans-serif';
    ctx.fillText(label, padding, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillText(value, width - padding, y);
    y += 28;
  };

  drawMetaRow('Receipt No.', order.receiptNumber);
  drawMetaRow('Date & Time', formatDateTime(order.createdAtMs));
  drawMetaRow('Order Type', order.orderType.toUpperCase());
  drawMetaRow('Cashier', order.cashierName);
  if (order.customerName) {
    drawMetaRow('Customer', order.customerName);
  }
  if (order.deliveryNote) {
    drawMetaRow('Delivery Area', order.deliveryNote);
  }
  if (order.notes) {
    drawMetaRow('Notes', order.notes.slice(0, 44));
  }

  y += 10;
  ctx.strokeStyle = '#E2E8F0';
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(padding, y);
  ctx.lineTo(width - padding, y);
  ctx.stroke();
  ctx.setLineDash([]);
  y += 26;

  // Items header
  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748B';
  ctx.font = '700 14px "DM Sans", sans-serif';
  ctx.fillText('ORDERED ITEMS', padding, y);
  ctx.textAlign = 'right';
  ctx.fillText('AMOUNT', width - padding, y);
  y += 20;

  // Line items with picture thumbnails
  order.items.forEach((item, idx) => {
    const thumbW = 68;
    const thumbH = 51;
    const thumbX = padding;
    const thumbY = y + 8;

    const thumb = itemImgs[idx];
    ctx.save();
    drawRoundedRect(ctx, thumbX, thumbY, thumbW, thumbH, 8);
    ctx.clip();
    if (thumb) {
      ctx.drawImage(thumb, thumbX, thumbY, thumbW, thumbH);
    } else {
      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(thumbX, thumbY, thumbW, thumbH);
    }
    ctx.restore();

    // Border around thumb
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    drawRoundedRect(ctx, thumbX, thumbY, thumbW, thumbH, 8);
    ctx.stroke();

    const textX = thumbX + thumbW + 16;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 17px "DM Sans", sans-serif';
    const displayName = item.name.length > 34 ? `${item.name.slice(0, 33)}…` : item.name;
    ctx.fillText(displayName, textX, y + 29);

    ctx.fillStyle = '#64748B';
    ctx.font = '500 14px "JetBrains Mono", monospace';
    const subDetail = item.variant
      ? `${item.qty} × ${formatPeso(item.price)} · ${item.variant}`
      : `${item.qty} × ${formatPeso(item.price)}`;
    ctx.fillText(subDetail, textX, y + 51);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillText(formatPeso(item.price * item.qty), width - padding, y + 36);

    y += rowHeight;
  });

  y += 12;
  ctx.strokeStyle = '#E2E8F0';
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(padding, y);
  ctx.lineTo(width - padding, y);
  ctx.stroke();
  ctx.setLineDash([]);
  y += 30;

  // Totals
  const drawSummaryRow = (label: string, value: string, bold = false, highlight = false) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = bold ? '#0F172A' : '#475569';
    ctx.font = bold ? '700 18px "DM Sans", sans-serif' : '500 16px "DM Sans", sans-serif';
    ctx.fillText(label, padding, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = highlight ? '#C81E1E' : '#0F172A';
    ctx.font = bold ? '700 22px "JetBrains Mono", monospace' : '600 17px "JetBrains Mono", monospace';
    ctx.fillText(value, width - padding, y);
    y += bold ? 36 : 30;
  };

  drawSummaryRow('Subtotal', formatPeso(order.subtotal));
  drawSummaryRow('Delivery Fee (Manual)', formatPeso(order.deliveryFee));
  if (order.discount > 0) {
    drawSummaryRow('Discount', `-${formatPeso(order.discount)}`);
  }

  y += 4;
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padding, y);
  ctx.lineTo(width - padding, y);
  ctx.stroke();
  y += 34;

  drawSummaryRow('GRAND TOTAL', formatPeso(order.total), true, true);

  drawSummaryRow('Payment Method', order.paymentMethod.toUpperCase());
  if (order.paymentMethod === 'cash') {
    drawSummaryRow('Cash Received', formatPeso(order.cashReceived));
    drawSummaryRow('Change Due', formatPeso(order.changeDue));
  }

  y += 24;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Thank you for ordering from Pepper Spot!', width / 2, y);
  y += 24;
  ctx.fillStyle = '#64748B';
  ctx.font = '500 14px "DM Sans", sans-serif';
  ctx.fillText('Freshly Made · Budget Friendly · Deliciously Satisfying', width / 2, y);

  return canvas.toDataURL('image/png');
}
