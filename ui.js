// 钱缩水了 - UI 交互与可视化

let currentAnalysis = null;
let currentScrubYear = 0;

// 初始化
document.addEventListener('DOMContentLoaded', () => {
  // 尝试从本地存储恢复
  const saved = localStorage.getItem('moneyShrinkagewData');
  if (saved) {
    try {
      const data = JSON.parse(saved);
      document.getElementById('initialAmount').value = data.initialAmount;
      document.getElementById('annualRate').value = data.annualRate;
      document.getElementById('maxYears').value = data.maxYears;
      document.getElementById('monthlyExpense').value = data.monthlyExpense || '';
      document.getElementById('targetMonths').value = data.targetMonths || 12;
    } catch (e) {
      console.error('恢复数据失败', e);
    }
  }
  
  // 绑定图表交互
  setupChartInteraction();
});

// 加载示例
function loadExample() {
  document.getElementById('initialAmount').value = '100000';
  document.getElementById('annualRate').value = '5';
  document.getElementById('maxYears').value = '20';
  document.getElementById('monthlyExpense').value = '3000';
  document.getElementById('targetMonths').value = '12';
  calculate();
}

// 主计算函数
function calculate() {
  const initialAmount = parseFloat(document.getElementById('initialAmount').value);
  const annualRate = parseFloat(document.getElementById('annualRate').value) / 100;
  const maxYears = parseInt(document.getElementById('maxYears').value);
  const monthlyExpense = parseFloat(document.getElementById('monthlyExpense').value) || 0;
  const targetMonths = parseInt(document.getElementById('targetMonths').value);
  
  if (isNaN(initialAmount) || isNaN(annualRate) || isNaN(maxYears)) {
    alert('请填写有效的数值');
    return;
  }
  
  if (initialAmount <= 0) {
    alert('初始金额必须大于 0');
    return;
  }
  
  if (annualRate <= -1) {
    alert('通胀率不能低于 -100%');
    return;
  }
  
  // 执行分析
  currentAnalysis = AppCore.analyzeInflation({
    initialAmount,
    annualRate,
    maxYears,
    monthlyExpense: monthlyExpense > 0 ? monthlyExpense : null,
    targetMonths
  });
  
  if (currentAnalysis.error) {
    alert(currentAnalysis.error);
    return;
  }
  
  // 显示结果
  document.getElementById('resultsContainer').classList.remove('hidden');
  currentScrubYear = 0;
  
  renderTimeline();
  renderMilestones();
  renderCriticalPoints();
  renderSufficiency();
  renderComparison();
  updateCurrentPoint(0);
  
  // 滚动到结果区域
  document.getElementById('resultsContainer').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// 渲染时间线图表
function renderTimeline() {
  const canvas = document.getElementById('chartCanvas');
  const container = document.getElementById('chartContainer');
  const ctx = canvas.getContext('2d');
  
  // 设置 canvas 尺寸（高 DPI 支持）
  const rect = container.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  canvas.style.width = rect.width + 'px';
  canvas.style.height = rect.height + 'px';
  ctx.scale(dpr, dpr);
  
  const width = rect.width;
  const height = rect.height;
  const padding = { top: 40, right: 40, bottom: 40, left: 60 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  
  // 清空画布
  ctx.clearRect(0, 0, width, height);
  
  // 背景
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, width, height);
  
  // 绘制网格线
  ctx.strokeStyle = '#e0e0e0';
  ctx.lineWidth = 1;
  
  // 水平网格线（每 25%）
  for (let i = 0; i <= 4; i++) {
    const y = padding.top + (chartHeight * (1 - i / 4));
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(padding.left + chartWidth, y);
    ctx.stroke();
  }
  
  // Y 轴标签
  ctx.fillStyle = '#666';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= 4; i++) {
    const y = padding.top + (chartHeight * (1 - i / 4));
    const label = (i * 25) + '%';
    ctx.fillText(label, padding.left - 10, y);
  }
  
  // X 轴标签（每 5 年或适应性）
  const timeline = currentAnalysis.timeline;
  const maxYears = currentAnalysis.input.maxYears;
  const step = maxYears <= 10 ? 1 : maxYears <= 20 ? 2 : 5;
  
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let year = 0; year <= maxYears; year += step) {
    const x = padding.left + (chartWidth * year / maxYears);
    ctx.fillText(year + '年', x, height - padding.bottom + 10);
    
    // 垂直网格线
    ctx.strokeStyle = '#e0e0e0';
    ctx.beginPath();
    ctx.moveTo(x, padding.top);
    ctx.lineTo(x, padding.top + chartHeight);
    ctx.stroke();
  }
  
  // 绘制关键阈值线
  const thresholds = [
    { percent: 50, color: '#ff9800', label: '50% 临界' },
    { percent: 25, color: '#f44336', label: '25% 临界' }
  ];
  
  thresholds.forEach(t => {
    const y = padding.top + (chartHeight * (1 - t.percent / 100));
    ctx.strokeStyle = t.color;
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(padding.left + chartWidth, y);
    ctx.stroke();
    ctx.setLineDash([]);
  });
  
  // 绘制购买力曲线
  ctx.strokeStyle = '#c41e3a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  
  timeline.forEach((point, index) => {
    const x = padding.left + (chartWidth * point.year / maxYears);
    const y = padding.top + (chartHeight * (1 - point.percentRemaining / 100));
    
    if (index === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  });
  
  ctx.stroke();
  
  // 填充曲线下方区域
  ctx.lineTo(padding.left + chartWidth, padding.top + chartHeight);
  ctx.lineTo(padding.left, padding.top + chartHeight);
  ctx.closePath();
  ctx.fillStyle = 'rgba(196, 30, 58, 0.1)';
  ctx.fill();
  
  // 图表标题
  ctx.fillStyle = '#333';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('购买力随时间变化（% 保留）', padding.left, 10);
  
  // 更新提示信息
  const rateText = currentAnalysis.input.annualRatePercent;
  const isInflation = currentAnalysis.input.annualRate > 0;
  const isDeflation = currentAnalysis.input.annualRate < 0;
  
  let infoText = '';
  if (isInflation) {
    infoText = `年通胀率 ${rateText}%，购买力逐年下降。拖动图表查看任意时点详情。`;
  } else if (isDeflation) {
    infoText = `年通缩率 ${Math.abs(parseFloat(rateText))}%，购买力逐年增强。拖动图表查看任意时点详情。`;
  } else {
    infoText = `零通胀，购买力保持不变。`;
  }
  
  document.getElementById('timelineInfo').textContent = infoText;
}

// 设置图表交互
function setupChartInteraction() {
  const canvas = document.getElementById('chartCanvas');
  const container = document.getElementById('chartContainer');
  
  let isDragging = false;
  
  const handleMove = (clientX) => {
    if (!currentAnalysis) return;
    
    const rect = container.getBoundingClientRect();
    const x = clientX - rect.left;
    const padding = { left: 60, right: 40 };
    const chartWidth = rect.width - padding.left - padding.right;
    
    if (x < padding.left || x > rect.width - padding.right) return;
    
    const relativeX = (x - padding.left) / chartWidth;
    const year = Math.round(relativeX * currentAnalysis.input.maxYears);
    const clampedYear = Math.max(0, Math.min(year, currentAnalysis.input.maxYears));
    
    updateScrubber(clampedYear);
    updateCurrentPoint(clampedYear);
  };
  
  // 鼠标事件
  canvas.addEventListener('mousedown', (e) => {
    isDragging = true;
    handleMove(e.clientX);
  });
  
  canvas.addEventListener('mousemove', (e) => {
    if (isDragging) {
      handleMove(e.clientX);
    }
  });
  
  canvas.addEventListener('mouseup', () => {
    isDragging = false;
  });
  
  canvas.addEventListener('mouseleave', () => {
    isDragging = false;
  });
  
  // 触摸事件
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    isDragging = true;
    handleMove(e.touches[0].clientX);
  });
  
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (isDragging) {
      handleMove(e.touches[0].clientX);
    }
  });
  
  canvas.addEventListener('touchend', (e) => {
    e.preventDefault();
    isDragging = false;
  });
}

// 更新刷子位置
function updateScrubber(year) {
  currentScrubYear = year;
  
  const container = document.getElementById('chartContainer');
  const rect = container.getBoundingClientRect();
  const padding = { left: 60, right: 40 };
  const chartWidth = rect.width - padding.left - padding.right;
  
  const x = padding.left + (chartWidth * year / currentAnalysis.input.maxYears);
  
  const scrubberLine = document.getElementById('scrubberLine');
  const scrubberLabel = document.getElementById('scrubberLabel');
  
  scrubberLine.style.left = x + 'px';
  scrubberLabel.style.left = x + 'px';
  scrubberLabel.textContent = `第 ${year} 年`;
}

// 更新当前点信息
function updateCurrentPoint(year) {
  const point = currentAnalysis.timeline[year];
  if (!point) return;
  
  const html = `
    <div class="result-card">
      <div class="result-label">第 ${year} 年</div>
      <div class="result-value">${point.percentRemaining.toFixed(1)}%</div>
      <div class="result-detail">剩余购买力</div>
    </div>
    
    <div class="result-card">
      <div class="result-label">实际价值</div>
      <div class="result-value">¥${formatNumber(point.realValue)}</div>
      <div class="result-detail">相当于今天的购买力</div>
    </div>
    
    <div class="result-card">
      <div class="result-label">损失金额</div>
      <div class="result-value">¥${formatNumber(currentAnalysis.input.initialAmount - point.realValue)}</div>
      <div class="result-detail">已被通胀侵蚀</div>
    </div>
  `;
  
  document.getElementById('currentPointInfo').innerHTML = html;
}

// 渲染里程碑表格
function renderMilestones() {
  const milestones = currentAnalysis.milestones;
  
  let html = `
    <thead>
      <tr>
        <th>年份</th>
        <th class="number">剩余百分比</th>
        <th class="number">实际价值（元）</th>
        <th class="number">损失金额（元）</th>
      </tr>
    </thead>
    <tbody>
  `;
  
  milestones.forEach(m => {
    const loss = currentAnalysis.input.initialAmount - m.realValue;
    html += `
      <tr>
        <td>第 ${m.year} 年</td>
        <td class="number">${m.percentRemaining.toFixed(2)}%</td>
        <td class="number">¥${formatNumber(m.realValue)}</td>
        <td class="number">¥${formatNumber(loss)}</td>
      </tr>
    `;
  });
  
  html += '</tbody>';
  document.getElementById('milestonesTable').innerHTML = html;
}

// 渲染临界点
function renderCriticalPoints() {
  const cp = currentAnalysis.criticalPoints;
  
  let html = '';
  
  if (cp.halfValue !== null) {
    html += `
      <div class="result-card">
        <div class="result-label">半值点</div>
        <div class="result-value">${cp.halfValue.toFixed(1)} 年</div>
        <div class="result-detail">购买力降至 50%</div>
      </div>
    `;
  }
  
  if (cp.quarterValue !== null) {
    html += `
      <div class="result-card">
        <div class="result-label">四分之一值点</div>
        <div class="result-value">${cp.quarterValue.toFixed(1)} 年</div>
        <div class="result-detail">购买力降至 25%</div>
      </div>
    `;
  }
  
  if (cp.tenPercent !== null) {
    html += `
      <div class="result-card">
        <div class="result-label">10% 临界点</div>
        <div class="result-value">${cp.tenPercent.toFixed(1)} 年</div>
        <div class="result-detail">购买力降至 10%</div>
      </div>
    `;
  }
  
  if (!html) {
    html = '<div class="result-card"><div class="result-detail">在分析时段内未达到这些临界点</div></div>';
  }
  
  document.getElementById('criticalPointsInfo').innerHTML = html;
}

// 渲染储蓄充足性
function renderSufficiency() {
  const suff = currentAnalysis.sufficiency;
  
  if (!suff) {
    document.getElementById('sufficiencyContainer').classList.add('hidden');
    return;
  }
  
  document.getElementById('sufficiencyContainer').classList.remove('hidden');
  
  const alertBox = document.getElementById('sufficiencyAlert');
  const infoBox = document.getElementById('sufficiencyInfo');
  
  if (suff.insufficientYear === null) {
    alertBox.textContent = `储蓄充足：当前 ¥${formatNumber(currentAnalysis.input.initialAmount)} 可持续覆盖 ${suff.targetMonths} 个月开支（¥${formatNumber(suff.targetAmount)}），在分析时段内不会不足。`;
    infoBox.innerHTML = '<div class="result-card"><div class="result-detail">储蓄充裕，购买力下降速度慢于开支需求</div></div>';
  } else if (suff.insufficientYear === 0) {
    alertBox.textContent = `储蓄不足：当前 ¥${formatNumber(currentAnalysis.input.initialAmount)} 已无法覆盖 ${suff.targetMonths} 个月开支（需要 ¥${formatNumber(suff.targetAmount)}）。`;
    infoBox.innerHTML = '<div class="result-card"><div class="result-detail">建议增加储蓄或降低目标覆盖月数</div></div>';
  } else {
    alertBox.textContent = `预警：在第 ${suff.insufficientYear.toFixed(1)} 年，储蓄实际价值将降至无法覆盖 ${suff.targetMonths} 个月开支。`;
    
    const html = `
      <div class="result-card">
        <div class="result-label">当前储蓄</div>
        <div class="result-value">¥${formatNumber(currentAnalysis.input.initialAmount)}</div>
        <div class="result-detail">可覆盖 ${(currentAnalysis.input.initialAmount / suff.monthlyExpense).toFixed(1)} 个月</div>
      </div>
      
      <div class="result-card">
        <div class="result-label">目标要求</div>
        <div class="result-value">¥${formatNumber(suff.targetAmount)}</div>
        <div class="result-detail">${suff.targetMonths} 个月 × ¥${formatNumber(suff.monthlyExpense)}</div>
      </div>
      
      <div class="result-card">
        <div class="result-label">充足期限</div>
        <div class="result-value">${suff.insufficientYear.toFixed(1)} 年</div>
        <div class="result-detail">之后储蓄将不足目标</div>
      </div>
    `;
    
    infoBox.innerHTML = html;
  }
}

// 渲染情景对比
function renderComparison() {
  const comparison = currentAnalysis.scenarioComparison;
  
  document.getElementById('compareAmount').textContent = '¥' + formatNumber(currentAnalysis.input.initialAmount);
  
  let html = `
    <thead>
      <tr>
        <th>情景</th>
        <th>年通胀率</th>
        <th class="number">1年后</th>
        <th class="number">5年后</th>
        <th class="number">10年后</th>
        <th class="number">20年后</th>
      </tr>
    </thead>
    <tbody>
  `;
  
  comparison.forEach(scenario => {
    html += `<tr>`;
    html += `<td>${scenario.scenario}</td>`;
    html += `<td>${(scenario.rate * 100).toFixed(1)}%</td>`;
    
    scenario.values.forEach(v => {
      html += `<td class="number">${v.percent.toFixed(1)}%<br><span style="font-size: 12px; color: #888;">¥${formatNumber(v.realValue)}</span></td>`;
    });
    
    html += `</tr>`;
  });
  
  html += '</tbody>';
  document.getElementById('comparisonTable').innerHTML = html;
}

// 格式化数字
function formatNumber(num) {
  if (num === null || num === undefined || isNaN(num)) return '—';
  if (Math.abs(num) < 0.01) return '0.00';
  return num.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// 导出 CSV
function exportCSV() {
  const timeline = currentAnalysis.timeline;
  
  let csv = 'Year,Percent Remaining,Real Value,Loss\n';
  timeline.forEach(point => {
    const loss = currentAnalysis.input.initialAmount - point.realValue;
    csv += `${point.year},${point.percentRemaining.toFixed(2)},${point.realValue.toFixed(2)},${loss.toFixed(2)}\n`;
  });
  
  downloadFile('钱缩水了-时间线.csv', csv);
}

// 导出 Markdown
function exportMarkdown() {
  let md = `# 钱缩水了 - 购买力侵蚀分析报告\n\n`;
  md += `**初始金额**: ¥${formatNumber(currentAnalysis.input.initialAmount)}\n`;
  md += `**年通胀率**: ${currentAnalysis.input.annualRatePercent}%\n`;
  md += `**分析年限**: ${currentAnalysis.input.maxYears} 年\n\n`;
  
  md += `## 关键里程碑\n\n`;
  md += `| 年份 | 剩余百分比 | 实际价值（元） | 损失金额（元） |\n`;
  md += `|------|------------|----------------|----------------|\n`;
  
  currentAnalysis.milestones.forEach(m => {
    const loss = currentAnalysis.input.initialAmount - m.realValue;
    md += `| ${m.year} | ${m.percentRemaining.toFixed(2)}% | ${formatNumber(m.realValue)} | ${formatNumber(loss)} |\n`;
  });
  
  md += `\n## 临界点\n\n`;
  const cp = currentAnalysis.criticalPoints;
  if (cp.halfValue) md += `- **半值点**: 第 ${cp.halfValue.toFixed(1)} 年\n`;
  if (cp.quarterValue) md += `- **四分之一值点**: 第 ${cp.quarterValue.toFixed(1)} 年\n`;
  if (cp.tenPercent) md += `- **10% 临界点**: 第 ${cp.tenPercent.toFixed(1)} 年\n`;
  
  md += `\n---\n生成时间: ${new Date().toLocaleString('zh-CN')}\n`;
  
  downloadFile('钱缩水了-报告.md', md);
}

// 导出 JSON
function exportJSON() {
  const json = JSON.stringify(currentAnalysis, null, 2);
  downloadFile('钱缩水了-数据.json', json);
}

// 导出 PNG 结果卡
function exportPNG() {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  
  // 背景
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  
  // 标题
  ctx.fillStyle = '#c41e3a';
  ctx.font = 'bold 48px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('钱缩水了', 540, 80);
  
  ctx.fillStyle = '#666';
  ctx.font = '24px sans-serif';
  ctx.fillText('购买力侵蚀分析', 540, 130);
  
  // 核心数据
  let y = 220;
  
  ctx.fillStyle = '#333';
  ctx.font = 'bold 32px sans-serif';
  ctx.textAlign = 'left';
  
  ctx.fillText(`初始金额: ¥${formatNumber(currentAnalysis.input.initialAmount)}`, 80, y);
  y += 60;
  ctx.fillText(`年通胀率: ${currentAnalysis.input.annualRatePercent}%`, 80, y);
  y += 60;
  ctx.fillText(`分析时段: ${currentAnalysis.input.maxYears} 年`, 80, y);
  
  y += 100;
  
  // 关键里程碑（前 5 个）
  ctx.fillStyle = '#c41e3a';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('关键里程碑', 80, y);
  y += 50;
  
  ctx.font = '24px sans-serif';
  ctx.fillStyle = '#333';
  
  currentAnalysis.milestones.slice(0, 5).forEach(m => {
    ctx.fillText(`第 ${m.year} 年: ${m.percentRemaining.toFixed(1)}% | ¥${formatNumber(m.realValue)}`, 80, y);
    y += 50;
  });
  
  // 临界点
  y += 50;
  ctx.fillStyle = '#c41e3a';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('临界点', 80, y);
  y += 50;
  
  ctx.font = '24px sans-serif';
  ctx.fillStyle = '#333';
  
  const cp = currentAnalysis.criticalPoints;
  if (cp.halfValue) {
    ctx.fillText(`购买力降至 50%: 第 ${cp.halfValue.toFixed(1)} 年`, 80, y);
    y += 50;
  }
  if (cp.quarterValue) {
    ctx.fillText(`购买力降至 25%: 第 ${cp.quarterValue.toFixed(1)} 年`, 80, y);
    y += 50;
  }
  
  // 底部说明
  y = canvas.height - 150;
  ctx.fillStyle = '#888';
  ctx.font = '20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('简化模型，实际购买力受多种因素影响', 540, y);
  y += 40;
  ctx.fillText('通胀率由用户输入，不代表任何官方数据', 540, y);
  y += 40;
  ctx.fillText(`生成时间: ${new Date().toLocaleString('zh-CN')}`, 540, y);
  
  // 下载
  canvas.toBlob(blob => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '钱缩水了-结果卡.png';
    a.click();
    URL.revokeObjectURL(url);
  });
}

// 保存到本地存储
function saveToLocal() {
  const data = {
    initialAmount: document.getElementById('initialAmount').value,
    annualRate: document.getElementById('annualRate').value,
    maxYears: document.getElementById('maxYears').value,
    monthlyExpense: document.getElementById('monthlyExpense').value,
    targetMonths: document.getElementById('targetMonths').value,
    savedAt: new Date().toISOString()
  };
  
  localStorage.setItem('moneyShrinkageData', JSON.stringify(data));
  alert('已保存到浏览器本地存储');
}

// 从本地存储恢复
function loadFromLocal() {
  const saved = localStorage.getItem('moneyShrinkageData');
  if (!saved) {
    alert('没有找到保存的数据');
    return;
  }
  
  try {
    const data = JSON.parse(saved);
    document.getElementById('initialAmount').value = data.initialAmount;
    document.getElementById('annualRate').value = data.annualRate;
    document.getElementById('maxYears').value = data.maxYears;
    document.getElementById('monthlyExpense').value = data.monthlyExpense || '';
    document.getElementById('targetMonths').value = data.targetMonths || 12;
    
    alert('已恢复数据，点击"计算"查看结果');
  } catch (e) {
    alert('恢复数据失败: ' + e.message);
  }
}

// 下载文件辅助函数
function downloadFile(filename, content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
