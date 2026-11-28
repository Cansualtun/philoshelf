import {buildTreeSvgString, getPhaseStats, getTreeStage} from './progress-tree.jsx';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadSvgImage(svgString) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Ağaç görseli hazırlanamadı.'));
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgString);
  });
}

function drawCenteredText(ctx, text, x, y, maxWidth) {
  if (maxWidth) ctx.fillText(text, x, y, maxWidth);
  else ctx.fillText(text, x, y);
}

export async function renderShareCardBlob({
  format = 'story',
  seriesTitle = '15 Dakikalık Seri',
  userName = '',
  completedDays = [],
  totalDays = 30,
  streak = 0,
  totalMinutes = 0,
}) {
  const isStory = format === 'story';
  const width = 1080;
  const height = isStory ? 1920 : 1080;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const doneSet = new Set(completedDays);
  const completedCount = doneSet.size;
  const pct = Math.round((completedCount / totalDays) * 100);
  const stage = getTreeStage(completedCount);
  const phases = getPhaseStats(doneSet);

  // 1. Warm paper background + ambient radial glows
  ctx.fillStyle = '#f4f1e9';
  ctx.fillRect(0, 0, width, height);

  const glow1 = ctx.createRadialGradient(80, 120, 20, 80, 120, 620);
  glow1.addColorStop(0, 'rgba(219, 228, 209, 0.65)');
  glow1.addColorStop(1, 'rgba(219, 228, 209, 0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, width, height);

  const glow2 = ctx.createRadialGradient(width - 80, height - 120, 20, width - 80, height - 120, 620);
  glow2.addColorStop(0, 'rgba(231, 216, 191, 0.55)');
  glow2.addColorStop(1, 'rgba(231, 216, 191, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient botanical rings
  ctx.save();
  ctx.strokeStyle = 'rgba(118, 139, 99, 0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(110, -40, 340, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(width - 90, height + 60, 390, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Outer editorial frame
  const pad = isStory ? 54 : 40;
  roundRect(ctx, pad, pad, width - pad * 2, height - pad * 2, 34);
  ctx.strokeStyle = 'rgba(195, 204, 181, 0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const sans = '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  const serif = 'Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Load crisp SVG tree image
  const treeImg = await loadSvgImage(buildTreeSvgString(completedDays));

  if (isStory) {
    // --- 9:16 STORY LAYOUT (1080 x 1920) ---
    // Top Emblem
    ctx.beginPath();
    ctx.arc(width / 2, 165, 42, 0, Math.PI * 2);
    ctx.fillStyle = '#284638';
    ctx.fill();
    ctx.strokeStyle = 'rgba(178, 188, 163, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(width / 2, 165, 50, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#f2eedf';
    ctx.font = `italic 56px ${serif}`;
    ctx.fillText('p', width / 2 - 2, 168);

    // Eyebrow
    ctx.fillStyle = '#6d7b62';
    ctx.font = `700 20px ${sans}`;
    drawCenteredText(ctx, 'PHİLOSHELF  ·  30 GÜNLÜK SERİ', width / 2, 260);

    // Title
    ctx.fillStyle = '#263f35';
    ctx.font = `400 72px ${serif}`;
    drawCenteredText(ctx, `${seriesTitle}.`, width / 2, 345, width - 170);

    // User name / subtitle
    ctx.fillStyle = '#687365';
    ctx.font = `500 27px ${sans}`;
    const who = userName ? `${userName} · İlerleme Ağacı` : '30 Günlük İlerleme Ağacı';
    drawCenteredText(ctx, who, width / 2, 412, width - 180);

    // Stage pill
    const pillText = `✦  ${stage.name}  ·  %${pct}`;
    ctx.font = `600 24px ${sans}`;
    const pillW = Math.max(270, ctx.measureText(pillText).width + 64);
    roundRect(ctx, width / 2 - pillW / 2, 466, pillW, 56, 28);
    ctx.fillStyle = '#fbf3e8';
    ctx.fill();
    ctx.strokeStyle = '#d9bea0';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#7c522d';
    ctx.fillText(pillText, width / 2, 495);

    // Centerpiece Tree
    const treeW = 790;
    const treeH = Math.round((305 / 360) * treeW);
    ctx.drawImage(treeImg, width / 2 - treeW / 2, 545, treeW, treeH);

    // Stats Card
    const cardX = 96;
    const cardY = 1235;
    const cardW = width - cardX * 2;
    const cardH = 445;
    roundRect(ctx, cardX, cardY, cardW, cardH, 30);
    ctx.fillStyle = '#fffdf8';
    ctx.fill();
    ctx.strokeStyle = '#d8ddce';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 4 Metrics Row
    const stats = [
      {label: 'TAMAMLANAN', value: `${completedCount}/${totalDays}`},
      {label: 'İLERLEME', value: `%${pct}`},
      {label: 'SERİ', value: `${streak} gün`},
      {label: 'TOPLAM', value: `${totalMinutes} dk`},
    ];
    const colW = (cardW - 60) / 4;
    stats.forEach((st, i) => {
      const cx = cardX + 30 + colW * i + colW / 2;
      ctx.fillStyle = '#727e6a';
      ctx.font = `700 17px ${sans}`;
      ctx.fillText(st.label, cx, cardY + 68);
      ctx.fillStyle = '#263f35';
      ctx.font = `400 44px ${serif}`;
      ctx.fillText(st.value, cx, cardY + 124);
    });

    // Divider inside card
    ctx.strokeStyle = '#e6eadc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cardX + 42, cardY + 184);
    ctx.lineTo(cardX + cardW - 42, cardY + 184);
    ctx.stroke();

    // 3 Phase Bars
    const phaseGap = 28;
    const phaseW = (cardW - 84 - phaseGap * 2) / 3;
    phases.forEach((ph, i) => {
      const px = cardX + 42 + i * (phaseW + phaseGap);
      const py = cardY + 230;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#6d7b62';
      ctx.font = `700 18px ${sans}`;
      ctx.fillText(ph.range.toUpperCase(), px, py);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#263f35';
      ctx.font = `600 20px ${sans}`;
      ctx.fillText(`${ph.done}/10`, px + phaseW, py);

      // Bar track
      roundRect(ctx, px, py + 24, phaseW, 14, 7);
      ctx.fillStyle = '#e7ecdc';
      ctx.fill();
      if (ph.done > 0) {
        roundRect(ctx, px, py + 24, Math.max(14, (phaseW * ph.done) / 10), 14, 7);
        ctx.fillStyle = i === 2 && ph.done === 10 ? '#a77b50' : '#284638';
        ctx.fill();
      }
    });

    // Stage quote inside card bottom
    ctx.textAlign = 'center';
    ctx.fillStyle = '#687365';
    ctx.font = `italic 24px ${serif}`;
    drawCenteredText(ctx, `“${stage.summary}”`, width / 2, cardY + 372, cardW - 80);

    // Footer Signature
    ctx.fillStyle = '#748067';
    ctx.font = `700 20px ${sans}`;
    ctx.fillText('HER GÜN 15 DAKİKA  ✳  links.philoshelf.com/series', width / 2, 1790);
  } else {
    // --- 1:1 SQUARE LAYOUT (1080 x 1080) ---
    ctx.fillStyle = '#6d7b62';
    ctx.font = `700 18px ${sans}`;
    ctx.fillText('PHİLOSHELF  ·  30 GÜNLÜK SERİ', width / 2, 108);

    ctx.fillStyle = '#263f35';
    ctx.font = `400 54px ${serif}`;
    drawCenteredText(ctx, `${seriesTitle}.`, width / 2, 166, width - 160);

    const sub = userName
      ? `${userName}  ·  ${stage.name} (%${pct})`
      : `${stage.name}  ·  %${pct} Tamamlandı`;
    ctx.fillStyle = '#8b5e34';
    ctx.font = `600 22px ${sans}`;
    ctx.fillText(sub, width / 2, 218);

    // Tree in center
    const treeW = 540;
    const treeH = Math.round((305 / 360) * treeW);
    ctx.drawImage(treeImg, width / 2 - treeW / 2, 240, treeW, treeH);

    // Compact bottom stats card
    const cardX = 82;
    const cardY = 716;
    const cardW = width - cardX * 2;
    const cardH = 228;
    roundRect(ctx, cardX, cardY, cardW, cardH, 24);
    ctx.fillStyle = '#fffdf8';
    ctx.fill();
    ctx.strokeStyle = '#d8ddce';
    ctx.lineWidth = 2;
    ctx.stroke();

    const stats = [
      {label: 'TAMAMLANAN', value: `${completedCount}/${totalDays}`},
      {label: 'İLERLEME', value: `%${pct}`},
      {label: 'SERİ', value: `${streak} gün`},
      {label: 'TOPLAM', value: `${totalMinutes} dk`},
    ];
    const colW = (cardW - 40) / 4;
    stats.forEach((st, i) => {
      const cx = cardX + 20 + colW * i + colW / 2;
      ctx.fillStyle = '#727e6a';
      ctx.font = `700 15px ${sans}`;
      ctx.fillText(st.label, cx, cardY + 52);
      ctx.fillStyle = '#263f35';
      ctx.font = `400 36px ${serif}`;
      ctx.fillText(st.value, cx, cardY + 98);
    });

    // 3 Phase mini bars
    const phaseGap = 24;
    const phaseW = (cardW - 72 - phaseGap * 2) / 3;
    phases.forEach((ph, i) => {
      const px = cardX + 36 + i * (phaseW + phaseGap);
      const py = cardY + 158;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#6d7b62';
      ctx.font = `700 14px ${sans}`;
      ctx.fillText(ph.range.toUpperCase(), px, py);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#263f35';
      ctx.font = `600 15px ${sans}`;
      ctx.fillText(`${ph.done}/10`, px + phaseW, py);

      roundRect(ctx, px, py + 16, phaseW, 10, 5);
      ctx.fillStyle = '#e7ecdc';
      ctx.fill();
      if (ph.done > 0) {
        roundRect(ctx, px, py + 16, Math.max(10, (phaseW * ph.done) / 10), 10, 5);
        ctx.fillStyle = i === 2 && ph.done === 10 ? '#a77b50' : '#284638';
        ctx.fill();
      }
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = '#748067';
    ctx.font = `700 17px ${sans}`;
    ctx.fillText('HER GÜN 15 DAKİKA  ✳  links.philoshelf.com/series', width / 2, 992);
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('PNG oluşturulamadı.'))),
      'image/png'
    );
  });
}

export function buildShareCaption({seriesTitle, completedCount, totalDays, totalMinutes, streak}) {
  const stage = getTreeStage(completedCount);
  return `Philoshelf ${seriesTitle}'nde ${completedCount}/${totalDays} günü (${totalMinutes} dk · ${streak} gün seri) tamamladım 🌱 İlerleme ağacım "${stage.name}" evresinde! Sen de katıl: https://links.philoshelf.com/series`;
}
