/**
 * 模拟量通道值换算：「模拟量换算」页的纯计算部分。
 *
 * 依据 S7-1200 模拟量模块（SM1231）的数值表示：
 *   - 额定范围：电压 -27648 ~ 27648、电流 0 ~ 27648，满量程 27648 对应
 *     额定值（如 ±10 V、20 mA；4~20 mA 时数值 0 对应 4 mA、27648 对应 20 mA）；
 *   - 过冲：超出额定范围但模块仍可测量——电压 27649 ~ 32511 与
 *     -32512 ~ -27649；电流 27649 ~ 32511（上冲）与 -1 ~ -4864（下冲）；
 *   - 溢出：上溢 32512 ~ 32767、下溢 -32768 ~ -32513（电流为 -32768 ~ -4865），
 *     读数不可信；电流输入开路时模块通常读到 32767。
 */

/** 额定范围上限：对应电压/电流的额定满量程 */
export const RATED_LIMIT = 27648;

/** 上溢起始值：32512 ~ 32767 为上溢区 */
export const OVERFLOW_START = 32512;

/** 模块可表示的数值范围（16 位有符号整数） */
export const RAW_MIN = -32768;
export const RAW_MAX = 32767;

/**
 * 可选的模拟量档位。
 * nominal：满量程值（V 或 mA）；offset：数值 0 对应的物理量（4~20 mA 的 4 mA）。
 */
export const ANALOG_CHANNELS = [
  { value: 'v10', label: '±10V', kind: 'voltage', unit: 'V', nominal: 10, offset: 0 },
  { value: 'v5', label: '±5V', kind: 'voltage', unit: 'V', nominal: 5, offset: 0 },
  { value: 'v2_5', label: '±2.5V', kind: 'voltage', unit: 'V', nominal: 2.5, offset: 0 },
  { value: 'v1_25', label: '±1.25V', kind: 'voltage', unit: 'V', nominal: 1.25, offset: 0 },
  { value: 'i20', label: '0~20mA', kind: 'current', unit: 'mA', nominal: 20, offset: 0 },
  { value: 'i420', label: '4~20mA', kind: 'current', unit: 'mA', nominal: 16, offset: 4 },
];

/** 电压档位（页面按「电压 / 电流」分组展示） */
export const VOLTAGE_CHANNELS = ANALOG_CHANNELS.filter((item) => item.kind === 'voltage');

/** 电流档位 */
export const CURRENT_CHANNELS = ANALOG_CHANNELS.filter((item) => item.kind === 'current');

/** 通道数值输入进制：十进制 / 十六进制 */
export const INPUT_BASES = [
  { value: 'dec', label: '十进制' },
  { value: 'hex', label: '十六进制' },
];

/** 区间状态与展示文案 */
const STATUS_META = {
  rated: { label: '额定范围', tone: 'ok' },
  'overrange-high': { label: '过冲', tone: 'warn' },
  'overrange-low': { label: '下冲', tone: 'warn' },
  'overflow-high': { label: '上溢', tone: 'danger' },
  'overflow-low': { label: '下溢', tone: 'danger' },
};

/** 十进制整数（允许前导正负号） */
const DECIMAL_INTEGER = /^[+-]?\d+$/;

/** 十六进制输入：1~4 位，可带 0x 前缀（大小写均可） */
const HEX_VALUE = /^(?:0x|0X)?([0-9a-fA-F]{1,4})$/;

/** 数值的十六进制表示（16 位补码，如 -1 → 0xFFFF） */
export function formatHex(raw) {
  return `0x${(raw & 0xffff).toString(16).toUpperCase().padStart(4, '0')}`;
}

/** 档位的显示名（±10 V、4~20 mA 等） */
export function describeChannel(channel) {
  if (channel.kind === 'voltage') return `±${channel.nominal} V`;
  return `${channel.offset}~${channel.offset + channel.nominal} mA`;
}

/** 数值 → 物理量：实际值 = 偏置 + 数值 ÷ 27648 × 满量程 */
export function toPhysical(raw, channel) {
  return channel.offset + (raw / RATED_LIMIT) * channel.nominal;
}

/** 判断数值落在哪个区间 */
export function classifyRaw(raw, channel) {
  if (raw >= OVERFLOW_START) return 'overflow-high';
  if (channel.kind === 'voltage') {
    if (raw <= -OVERFLOW_START - 1) return 'overflow-low'; // -32513 ~ -32768
    if (raw > RATED_LIMIT) return 'overrange-high';
    if (raw < -RATED_LIMIT) return 'overrange-low';
    return 'rated';
  }
  if (raw <= -4865) return 'overflow-low'; // 电流下溢 -4865 ~ -32768
  if (raw > RATED_LIMIT) return 'overrange-high';
  if (raw < 0) return 'overrange-low'; // 电流下冲 -1 ~ -4864
  return 'rated';
}

/** 区间提示文案 */
function statusMessage(key, channel) {
  const isVoltage = channel.kind === 'voltage';
  switch (key) {
    case 'rated':
      return '数值处于额定范围内，换算结果即为实际电压 / 电流。';
    case 'overrange-high':
      return '数值超过额定上限 27648，进入过冲范围（27649 ~ 32511）：模块仍可测量，但精度不再保证。';
    case 'overrange-low':
      return isVoltage
        ? '数值低于额定下限 -27648，进入下冲范围（-32512 ~ -27649）：模块仍可测量，但精度不再保证。'
        : '数值低于额定下限 0，进入下冲范围（-4864 ~ -1）：模块仍可测量，但精度不再保证。';
    case 'overflow-high':
      return `数值进入上溢区（32512 ~ 32767），读数不可信${
        isVoltage ? '' : '；电流输入开路时模块通常读到 32767'
      }。`;
    default:
      return isVoltage
        ? '数值进入下溢区（-32768 ~ -32513），读数不可信。'
        : '数值进入下溢区（-32768 ~ -4865），读数不可信。';
  }
}

/**
 * 数值 + 档位 → 换算结果。
 * @param {number} raw 通道数值（-32768 ~ 32767 的整数）
 * @param {typeof ANALOG_CHANNELS[number]} channel 档位
 * @returns {{raw: number, hex: string, channel: object, value: number, percent: number,
 *   status: {key: string, label: string, tone: 'ok'|'warn'|'danger', message: string}}}
 */
export function convertAnalog(raw, channel) {
  const key = classifyRaw(raw, channel);
  return {
    type: 'success',
    raw,
    hex: formatHex(raw),
    channel,
    value: toPhysical(raw, channel),
    percent: (raw / RATED_LIMIT) * 100,
    status: { key, ...STATUS_META[key], message: statusMessage(key, channel) },
  };
}

/**
 * 解析输入的通道数值（须在模块可表示的范围内）。
 * 十进制只接受整数；十六进制按 16 位补码解释（0x8000 ~ 0xFFFF 为负数），
 * 与页面展示的十六进制保持一致。
 * @param {string} text 输入文本
 * @param {'dec'|'hex'} base 输入进制
 */
export function parseRawValue(text, base = 'dec') {
  const trimmed = text.trim();
  if (!trimmed) return { type: 'empty' };
  if (base === 'hex') {
    const matched = HEX_VALUE.exec(trimmed);
    if (!matched) {
      return {
        type: 'error',
        message: '请输入 16 位十六进制数（1~4 位，可带 0x 前缀，如 6C00、0x8000）',
      };
    }
    const unsigned = parseInt(matched[1], 16);
    const raw = unsigned > 0x7fff ? unsigned - 0x10000 : unsigned;
    return { type: 'success', raw, hex: formatHex(raw) };
  }
  if (!DECIMAL_INTEGER.test(trimmed)) {
    return { type: 'error', message: '请输入整数数值（如 0、13824、27648、-27648）' };
  }
  const raw = Number(trimmed.replace(/^\+/, ''));
  if (!Number.isSafeInteger(raw) || raw < RAW_MIN || raw > RAW_MAX) {
    return { type: 'error', message: `数值超出模块可表示范围（${RAW_MIN} ~ ${RAW_MAX}）` };
  }
  return { type: 'success', raw, hex: formatHex(raw) };
}

/** 实际值输入：允许小数与正负号（如 5、5.5、-2.5、.5） */
const DECIMAL_INPUT = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;

/** 解析输入的实际电压 / 电流值 */
export function parsePhysical(text) {
  const trimmed = text.trim();
  if (!trimmed) return { type: 'empty' };
  if (!DECIMAL_INPUT.test(trimmed)) {
    return { type: 'error', message: '请输入数值（可带小数与负号，如 5、5.5、-2.5）' };
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value)) {
    return { type: 'error', message: '数值过大，无法解析' };
  }
  return { type: 'success', value };
}

/** 该档位可表示的实际值范围（对应通道数值 -32768 ~ 32767） */
export function physicalLimits(channel) {
  return {
    min: toPhysical(RAW_MIN, channel),
    max: toPhysical(RAW_MAX, channel),
  };
}

/**
 * 实际值 → 通道数值：通道数值 =（实际值 - 偏置）÷ 满量程 × 27648，四舍五入取整。
 * PLC 通道只能写入整数，因此同时给出取整后的实际值与量化误差。
 * 精确值超出 -32768 ~ 32767 时返回 out-of-range（模块无法表示）。
 */
export function fromPhysical(physicalValue, channel) {
  const rawExact = ((physicalValue - channel.offset) / channel.nominal) * RATED_LIMIT;
  if (rawExact < RAW_MIN || rawExact > RAW_MAX) {
    const limits = physicalLimits(channel);
    return {
      type: 'out-of-range',
      rawExact,
      limits,
      message: `该实际值超出模块可表示范围（${formatPhysical(channel, limits.min)} ~ ${formatPhysical(
        channel,
        limits.max,
      )}）`,
    };
  }
  const rounded = Math.round(rawExact);
  const raw = rounded === 0 ? 0 : rounded;
  return {
    ...convertAnalog(raw, channel),
    input: physicalValue,
    rawExact,
    residual: physicalValue - toPhysical(raw, channel),
  };
}

/** 物理量按数量级选择单位，避免小数值被四舍五入成 0 */
export function formatPhysical(channel, value) {
  const isVoltage = channel.kind === 'voltage';
  const abs = Math.abs(value);
  if (abs === 0) return isVoltage ? '0.000 V' : '0.00 mA';
  if (isVoltage) {
    if (abs >= 0.1) return `${value.toFixed(3)} V`;
    if (abs >= 0.001) return `${(value * 1000).toFixed(2)} mV`;
    return `${(value * 1e6).toFixed(1)} µV`;
  }
  if (abs >= 10) return `${value.toFixed(2)} mA`;
  if (abs >= 1) return `${value.toFixed(3)} mA`;
  if (abs >= 0.001) return `${(value * 1000).toFixed(2)} µA`;
  return `${(value * 1e6).toFixed(1)} nA`;
}

/** 满量程百分比（数值 ÷ 27648 × 100%；避免出现「-0.0%」） */
export function formatPercent(percent) {
  const value = Math.abs(percent) < 0.05 ? 0 : percent;
  return `${value.toFixed(1)}%`;
}

/** 正向换算公式说明（数值 → 实际值） */
export function formulaText(channel) {
  if (channel.kind === 'voltage') {
    return `换算公式：实际电压 = 数值 ÷ 27648 × ${channel.nominal} V`;
  }
  if (channel.offset === 0) {
    return `换算公式：实际电流 = 数值 ÷ 27648 × ${channel.nominal} mA`;
  }
  return `换算公式：实际电流 = ${channel.offset} mA + 数值 ÷ 27648 × ${channel.nominal} mA`;
}

/** 反向换算公式说明（实际值 → 数值） */
export function inverseFormulaText(channel) {
  if (channel.kind === 'voltage') {
    return `换算公式：通道数值 = 实际电压 ÷ ${channel.nominal} V × 27648（四舍五入取整）`;
  }
  if (channel.offset === 0) {
    return `换算公式：通道数值 = 实际电流 ÷ ${channel.nominal} mA × 27648（四舍五入取整）`;
  }
  return `换算公式：通道数值 =（实际电流 - ${channel.offset} mA）÷ ${channel.nominal} mA × 27648（四舍五入取整）`;
}

/** 满量程对应关系提示 */
export function scaleHint(channel) {
  if (channel.kind === 'voltage') {
    return `满量程：27648 对应 ±${channel.nominal} V，0 对应 0 V`;
  }
  return `满量程：27648 对应 ${channel.offset + channel.nominal} mA，0 对应 ${channel.offset} mA`;
}

/** 该档位的区间参考表（按数值从大到小排列，与手册表格一致） */
export function regionRows(channel) {
  const isVoltage = channel.kind === 'voltage';
  return [
    { key: 'overflow-high', label: '上溢', range: '32512 ~ 32767' },
    { key: 'overrange-high', label: '过冲范围', range: '27649 ~ 32511' },
    { key: 'rated', label: '额定范围', range: isVoltage ? '-27648 ~ 27648' : '0 ~ 27648' },
    {
      key: 'overrange-low',
      label: '下冲范围',
      range: isVoltage ? '-32512 ~ -27649' : '-4864 ~ -1',
    },
    {
      key: 'overflow-low',
      label: '下溢',
      range: isVoltage ? '-32768 ~ -32513' : '-32768 ~ -4865',
    },
  ];
}
