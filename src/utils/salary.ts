import { SalarySettings, WorkLog } from '../types';

export interface DeductionBreakdown {
  id: string;
  name: string;
  percent: number;
  amount: number;
}

export interface SalarySummary {
  totalDays: number;
  totalRegularHours: number;
  totalOtHours: number;
  totalHours: number;
  basePay: number;
  otPay: number;
  extraPay: number;
  grossPay: number;
  deductions: DeductionBreakdown[];
  totalDeductionPercent: number;
  totalDeductionAmount: number;
  netPay: number;
}

export function calculateHoursFromTimes(
  startTime: string,
  endTime: string,
  breakMinutes: number,
  standardHoursPerDay: number
): { regularHours: number; otHours: number; totalHours: number } {
  if (!startTime || !endTime) {
    return { regularHours: 0, otHours: 0, totalHours: 0 };
  }
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) {
    return { regularHours: 0, otHours: 0, totalHours: 0 };
  }

  let startMin = sh * 60 + sm;
  let endMin = eh * 60 + em;
  if (endMin < startMin) {
    // Crosses midnight
    endMin += 24 * 60;
  }

  const netMinutes = Math.max(0, endMin - startMin - Math.max(0, breakMinutes || 0));
  const totalHours = Math.round((netMinutes / 60) * 100) / 100;
  const std = Math.max(0, standardHoursPerDay || 8);

  if (totalHours > std) {
    const otHours = Math.round((totalHours - std) * 100) / 100;
    return { regularHours: std, otHours, totalHours };
  }
  return { regularHours: totalHours, otHours: 0, totalHours };
}

export function calculateLogPay(log: WorkLog, settings: SalarySettings): {
  basePay: number;
  otPay: number;
  extraPay: number;
  totalPay: number;
} {
  const stdHours = Math.max(1, settings.standardHoursPerDay || 8);
  const otMult = Math.max(0, settings.otMultiplier || 1.5);
  const extraPay = Math.max(0, Number(log.extraPay) || 0);
  const dayMult = log.isDoublePay ? 2 : 1;

  if (settings.payMode === 'daily') {
    const basePay = settings.dailyRate * dayMult;
    const hourlyEquiv = settings.dailyRate / stdHours;
    const otPay = log.otHours * hourlyEquiv * otMult;
    return {
      basePay,
      otPay,
      extraPay,
      totalPay: basePay + otPay + extraPay,
    };
  }

  const basePay = log.hours * settings.hourlyRate * dayMult;
  const otPay = log.otHours * settings.hourlyRate * otMult;
  return {
    basePay,
    otPay,
    extraPay,
    totalPay: basePay + otPay + extraPay,
  };
}

export function calculateSalarySummary(
  logs: WorkLog[],
  settings: SalarySettings
): SalarySummary {
  let totalRegularHours = 0;
  let totalOtHours = 0;
  let basePay = 0;
  let otPay = 0;
  let extraPay = 0;

  for (const log of logs) {
    totalRegularHours += log.hours;
    totalOtHours += log.otHours;
    const pay = calculateLogPay(log, settings);
    basePay += pay.basePay;
    otPay += pay.otPay;
    extraPay += pay.extraPay;
  }

  const grossPay = basePay + otPay + extraPay;
  const enabledDeductions = settings.deductions.filter((d) => d.enabled && d.percent > 0);
  const deductions: DeductionBreakdown[] = enabledDeductions.map((d) => ({
    id: d.id,
    name: d.name,
    percent: d.percent,
    amount: (grossPay * d.percent) / 100,
  }));

  const totalDeductionPercent = enabledDeductions.reduce((acc, d) => acc + d.percent, 0);
  const totalDeductionAmount = deductions.reduce((acc, d) => acc + d.amount, 0);
  const netPay = Math.max(0, grossPay - totalDeductionAmount);

  return {
    totalDays: logs.length,
    totalRegularHours: Math.round(totalRegularHours * 100) / 100,
    totalOtHours: Math.round(totalOtHours * 100) / 100,
    totalHours: Math.round((totalRegularHours + totalOtHours) * 100) / 100,
    basePay,
    otPay,
    extraPay,
    grossPay,
    deductions,
    totalDeductionPercent,
    totalDeductionAmount,
    netPay,
  };
}

export function formatBaht(amount: number): string {
  return new Intl.NumberFormat('th-TH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function exportLogsToCSV(
  logs: WorkLog[],
  settings: SalarySettings,
  monthLabel: string
): void {
  const headers = [
    'วันที่',
    'เวลาเข้า',
    'เวลาออก',
    'พัก (นาที)',
    'ชั่วโมงปกติ',
    'ชั่วโมง OT',
    '2 แรง',
    'ค่าจ้างปกติ (บาท)',
    'ค่า OT (บาท)',
    'เงินพิเศษ (บาท)',
    'รวมก่อนหัก (บาท)',
    'หมายเหตุ',
  ];

  const rows = logs.map((log) => {
    const pay = calculateLogPay(log, settings);
    return [
      log.date,
      log.startTime,
      log.endTime,
      String(log.breakMinutes),
      String(log.hours),
      String(log.otHours),
      log.isDoublePay ? '2 แรง' : '-',
      pay.basePay.toFixed(2),
      pay.otPay.toFixed(2),
      pay.extraPay.toFixed(2),
      pay.totalPay.toFixed(2),
      `"${(log.note || '').replace(/"/g, '""')}"`,
    ].join(',');
  });

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `timework-${monthLabel}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
