/**
 * 整数按位展开：「Int转Steps」页的纯计算部分。
 * 把十进制整数按所选位宽展开成二进制位图，并给出所有为 1 的位号。
 *
 * 约定：
 *   - 位号恒按权重编号（位 n 的权重为 2^n，位 0 为最低位）；
 *   - 位图 / 二进制的位序固定为位 (位宽-1) → 位 0；
 *   - 字节序决定展开哪个数：大端直接展开输入的数值；小端先把数值的字节
 *     顺序完全倒过来（如 16 位 0x1234 → 0x3412）再展开，因此两种模式的
 *     二进制、位图与「为 1 的位」都不同；
 *   - 负数按所选位宽取补码（如 8 位 -1 = 1111 1111）。
 */

/** 可选位宽（单位：位） */
export const WIDTHS = [8, 16, 32];

/** 字节序显示模式：大端直接展开，小端先交换字节 */
export const BYTE_ORDER_OPTIONS = [
  { value: 'big', label: '大端', hint: '原样展开' },
  { value: 'little', label: '小端', hint: '先交换字节' },
];

/** 十进制整数（允许前导正负号） */
const DECIMAL_INTEGER = /^[+-]?\d+$/;

/** 取无符号值中第 byteIndex 个字节的值（字节号 0 = 最低字节） */
function byteValue(unsignedValue, byteIndex) {
  return Number((unsignedValue >> BigInt(byteIndex * 8)) & 0xffn);
}

/** 字节值的两位大写十六进制文本 */
function byteHex(byte) {
  return byte.toString(16).toUpperCase().padStart(2, '0');
}

/**
 * 解析输入文本为指定位宽可表示的整数（负数按补码折算为无符号值）。
 * @param {string} text 输入文本
 * @param {8|16|32} width 位宽
 * @returns {{type: 'empty'} | {type: 'error', message: string} |
 *   {type: 'success', original: string, unsignedValue: bigint, negative: boolean}}
 */
export function parseInput(text, width) {
  const trimmed = text.trim();
  if (!trimmed) return { type: 'empty' };
  if (!DECIMAL_INTEGER.test(trimmed)) {
    return { type: 'error', message: '请输入十进制整数（可带负号，如 13、255、-1）' };
  }
  let value;
  try {
    value = BigInt(trimmed.replace(/^\+/, ''));
  } catch {
    return { type: 'error', message: '数值过大，无法解析' };
  }
  const maxUnsigned = (1n << BigInt(width)) - 1n;
  const minSigned = -(1n << BigInt(width - 1));
  if (value > maxUnsigned) {
    return { type: 'error', message: `${width} 位最大表示 ${maxUnsigned}（无符号上限）` };
  }
  if (value < minSigned) {
    return { type: 'error', message: `${width} 位补码最小表示 ${minSigned}` };
  }
  const negative = value < 0n;
  return {
    type: 'success',
    original: value.toString(),
    unsignedValue: negative ? value + (1n << BigInt(width)) : value,
    negative,
  };
}

/**
 * 交换字节顺序：把位宽内的字节完全倒过来。
 * 8 位只有一个字节，交换后与原值相同；交换两次回到原值。
 */
export function swapBytes(unsignedValue, width) {
  const byteCount = width / 8;
  let result = 0n;
  for (let byteIndex = 0; byteIndex < byteCount; byteIndex += 1) {
    result = (result << 8n) | BigInt(byteValue(unsignedValue, byteIndex));
  }
  return result;
}

/**
 * 把无符号值展开为位图（数值位序：高字节在前，字节内 MSB → LSB）。
 * 调用方决定传入哪个数——小端模式先经 swapBytes 处理再调用本函数。
 *
 * @returns {{byteCount: number, bytes: Array<{index: number, hex: string,
 *   bits: Array<{index: number, value: 0|1}>}>, setBits: Array<{index: number, value: 1}>,
 *   binary: string}} 字节按数值位序（高字节在前）
 */
export function buildBitmap(unsignedValue, width) {
  const byteCount = width / 8;
  const allBytes = [];
  for (let byteIndex = 0; byteIndex < byteCount; byteIndex += 1) {
    const value = byteValue(unsignedValue, byteIndex);
    const bits = [];
    for (let offset = 7; offset >= 0; offset -= 1) {
      bits.push({
        index: byteIndex * 8 + offset,
        value: (value >> offset) & 1 ? 1 : 0,
      });
    }
    allBytes.push({ index: byteIndex, hex: byteHex(value), bits });
  }
  const bytes = [...allBytes].reverse();
  return {
    byteCount,
    bytes,
    setBits: allBytes
      .flatMap((byte) => byte.bits)
      .filter((bit) => bit.value === 1)
      .sort((a, b) => a.index - b.index),
    binary: bytes.map((byte) => byte.bits.map((bit) => bit.value).join('')).join(' '),
  };
}

/** 位图下方的字节序说明文案 */
export function byteOrderNote(byteCount, byteOrder) {
  if (byteCount === 1) return '8 位只有一个字节，两种模式的显示完全相同。';
  return byteOrder === 'little'
    ? '当前小端：先把数值的字节顺序倒过来，再按数值位序展开。'
    : '当前大端：直接展开输入的数值，不做字节交换。';
}
