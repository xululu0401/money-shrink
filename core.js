// 钱缩水了 - 购买力侵蚀计算器核心引擎

/**
 * 计算给定通胀率下的实际购买力
 * @param {number} nominal - 名义金额
 * @param {number} annualRate - 年通胀率（小数，如 0.05 表示 5%）
 * @param {number} years - 年数
 * @returns {number} 实际购买力（今天的等价金额）
 */
function calculateRealValue(nominal, annualRate, years) {
  if (annualRate <= -1) return Infinity; // 负通胀率不能低于 -100%
  if (years < 0) return NaN;
  return nominal / Math.pow(1 + annualRate, years);
}

/**
 * 计算未来等价金额（今天的钱在未来值多少）
 * @param {number} present - 现在的金额
 * @param {number} annualRate - 年通胀率
 * @param {number} years - 年数
 * @returns {number} 未来名义金额
 */
function calculateFutureNominal(present, annualRate, years) {
  if (annualRate <= -1) return 0;
  if (years < 0) return NaN;
  return present * Math.pow(1 + annualRate, years);
}

/**
 * 生成购买力时间线
 * @param {number} initialAmount - 初始金额
 * @param {number} annualRate - 年通胀率
 * @param {number} maxYears - 最大年数
 * @returns {Array<{year: number, realValue: number, percentRemaining: number}>}
 */
function generateTimeline(initialAmount, annualRate, maxYears) {
  const timeline = [];
  for (let year = 0; year <= maxYears; year++) {
    const realValue = calculateRealValue(initialAmount, annualRate, year);
    const percentRemaining = (realValue / initialAmount) * 100;
    timeline.push({
      year,
      realValue,
      percentRemaining
    });
  }
  return timeline;
}

/**
 * 查找临界点：购买力降至目标百分比的年份
 * @param {number} annualRate - 年通胀率
 * @param {number} targetPercent - 目标百分比（如 50 表示 50%）
 * @returns {number} 年数（可能是小数）
 */
function findCriticalYear(annualRate, targetPercent) {
  if (annualRate <= 0) return Infinity; // 零通胀或通缩不会贬值
  if (targetPercent >= 100) return 0;
  if (targetPercent <= 0) return Infinity;
  
  // 解方程: (1 / (1 + r)^t) = target/100
  // t = log(100/target) / log(1 + r)
  return Math.log(100 / targetPercent) / Math.log(1 + annualRate);
}

/**
 * 计算储蓄充足性：储蓄何时不足以覆盖 N 个月开支
 * @param {number} savings - 当前储蓄
 * @param {number} monthlyExpense - 月开支
 * @param {number} targetMonths - 目标覆盖月数（如 12）
 * @param {number} annualRate - 年通胀率
 * @returns {number|null} 不足的年份（null 表示永远充足）
 */
function findInsufficientYear(savings, monthlyExpense, targetMonths, annualRate) {
  if (monthlyExpense <= 0) return null;
  if (annualRate <= 0) {
    // 零通胀或通缩情况
    const months = savings / monthlyExpense;
    return months >= targetMonths ? null : 0;
  }
  
  const targetAmount = monthlyExpense * targetMonths;
  
  // 解方程: savings / (1 + r)^t = targetAmount
  // (1 + r)^t = savings / targetAmount
  // t = log(savings / targetAmount) / log(1 + r)
  
  if (savings >= targetAmount) {
    const years = Math.log(savings / targetAmount) / Math.log(1 + annualRate);
    return years;
  } else {
    return 0; // 现在就已经不足
  }
}

/**
 * 计算跨年等价金额
 * @param {number} amount - 金额
 * @param {number} fromYear - 起始年份（0 = 今年）
 * @param {number} toYear - 目标年份
 * @param {number} annualRate - 年通胀率
 * @returns {number} 等价金额
 */
function calculateEquivalent(amount, fromYear, toYear, annualRate) {
  const yearsDiff = toYear - fromYear;
  if (yearsDiff === 0) return amount;
  if (yearsDiff > 0) {
    // 未来 = 现在 × (1 + r)^t
    return calculateFutureNominal(amount, annualRate, yearsDiff);
  } else {
    // 过去 = 现在 / (1 + r)^t
    return calculateRealValue(amount, annualRate, -yearsDiff);
  }
}

/**
 * 生成里程碑表格
 * @param {number} initialAmount - 初始金额
 * @param {number} annualRate - 年通胀率
 * @param {Array<number>} milestones - 里程碑年份数组
 * @returns {Array<{year: number, realValue: number, nominalAmount: number, percentRemaining: number}>}
 */
function generateMilestones(initialAmount, annualRate, milestones) {
  return milestones.map(year => ({
    year,
    realValue: calculateRealValue(initialAmount, annualRate, year),
    nominalAmount: initialAmount, // 名义金额不变
    percentRemaining: (calculateRealValue(initialAmount, annualRate, year) / initialAmount) * 100
  }));
}

/**
 * 计算多情景对比
 * @param {number} initialAmount - 初始金额
 * @param {Array<{name: string, rate: number}>} scenarios - 情景数组
 * @param {Array<number>} years - 对比年份
 * @returns {Array<{scenario: string, rate: number, values: Array<{year: number, realValue: number, percent: number}>}>}
 */
function compareScenarios(initialAmount, scenarios, years) {
  return scenarios.map(scenario => ({
    scenario: scenario.name,
    rate: scenario.rate,
    values: years.map(year => ({
      year,
      realValue: calculateRealValue(initialAmount, scenario.rate, year),
      percent: (calculateRealValue(initialAmount, scenario.rate, year) / initialAmount) * 100
    }))
  }));
}

/**
 * 完整分析
 * @param {Object} params - 参数对象
 * @param {number} params.initialAmount - 初始金额
 * @param {number} params.annualRate - 年通胀率（小数）
 * @param {number} params.maxYears - 最大分析年限
 * @param {number} [params.monthlyExpense] - 月开支（可选）
 * @param {number} [params.targetMonths=12] - 目标覆盖月数（可选）
 * @returns {Object} 完整分析结果
 */
function analyzeInflation(params) {
  const {
    initialAmount,
    annualRate,
    maxYears,
    monthlyExpense = null,
    targetMonths = 12
  } = params;
  
  // 基础验证
  if (initialAmount <= 0 || annualRate <= -1 || maxYears <= 0) {
    return { error: '参数无效' };
  }
  
  // 生成时间线
  const timeline = generateTimeline(initialAmount, annualRate, maxYears);
  
  // 关键里程碑
  const milestones = generateMilestones(initialAmount, annualRate, [1, 3, 5, 10, 20, 30]);
  
  // 临界点
  const critical50 = findCriticalYear(annualRate, 50);
  const critical25 = findCriticalYear(annualRate, 25);
  const critical10 = findCriticalYear(annualRate, 10);
  
  // 储蓄充足性分析
  let sufficiencyAnalysis = null;
  if (monthlyExpense && monthlyExpense > 0) {
    const insufficientYear = findInsufficientYear(
      initialAmount,
      monthlyExpense,
      targetMonths,
      annualRate
    );
    
    sufficiencyAnalysis = {
      monthlyExpense,
      targetMonths,
      targetAmount: monthlyExpense * targetMonths,
      insufficientYear: insufficientYear === null ? null : Math.max(0, insufficientYear),
      currentlySufficient: insufficientYear === null || insufficientYear > 0
    };
  }
  
  // 情景对比
  const scenarios = [
    { name: '极低通胀', rate: 0.02 },
    { name: '低通胀', rate: 0.03 },
    { name: '中度通胀', rate: 0.05 },
    { name: '高通胀', rate: 0.10 },
    { name: '恶性通胀', rate: 0.50 }
  ];
  
  const comparison = compareScenarios(initialAmount, scenarios, [1, 5, 10, 20]);
  
  return {
    input: {
      initialAmount,
      annualRate,
      annualRatePercent: (annualRate * 100).toFixed(1),
      maxYears,
      monthlyExpense,
      targetMonths
    },
    timeline,
    milestones: milestones.filter(m => m.year <= maxYears),
    criticalPoints: {
      halfValue: critical50 <= maxYears ? critical50 : null,
      quarterValue: critical25 <= maxYears ? critical25 : null,
      tenPercent: critical10 <= maxYears ? critical10 : null
    },
    sufficiency: sufficiencyAnalysis,
    scenarioComparison: comparison
  };
}

// 导出函数
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    calculateRealValue,
    calculateFutureNominal,
    generateTimeline,
    findCriticalYear,
    findInsufficientYear,
    calculateEquivalent,
    generateMilestones,
    compareScenarios,
    analyzeInflation
  };
}

// 浏览器全局暴露
if (typeof window !== 'undefined') {
  window.AppCore = {
    calculateRealValue,
    calculateFutureNominal,
    generateTimeline,
    findCriticalYear,
    findInsufficientYear,
    calculateEquivalent,
    generateMilestones,
    compareScenarios,
    analyzeInflation
  };
}
