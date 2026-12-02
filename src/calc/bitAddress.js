/**
 * 位号 → 地址换算：「位号转地址」页的纯计算部分。
 *
 * 现场约定（与「Int转Steps」默认的 32 位小端同源）：
 *   - 位号从 0 开始，每 8 位（位号 0~7）为一个字节：
 *     字节序号 = 位号 / 8（0 基，向零取整）；
 *   - 地址显示为「字节号.位号」，点号后的位号是该字节内的位偏移（恒为 0~7）；
 *   - 地址里的字节号**不是**字节序号本身，而是相邻两个字节互换后的编号：
 *     字节序号 0 ↔ 1、2 ↔ 3、4 ↔ 5……即 字节号 = 字节序号 XOR 1，
 *     因此 位号 0 → 1.0、位号 8 → 0.0、位号 16 → 3.0、位号 24 → 2.0；
 *   - 字节号没有上限：位号用 BigInt 解析与换算，任意大的位号都能精确换算；
 *   - 反向：地址「字节号.位号」→ 位号 =（字节号 XOR 1）× 8 + 地址位号，
 *     其中地址位号必须为 0~7。
 */

/** 每个字节的位数（位号 0~7） */
export const BITS_PER_BYTE = 8;

/** 非负十进制整数（只允许数字，不接受符号与小数点） */
const NON_NEGATIVE_INTEGER = /^\d+$/;

/**
 * 位号 → 地址：字节序号 = 位号 / 8，字节号 = 字节序号 XOR 1，位号 = 位号 % 8。
 * 位号必须非负（输入侧由 parseBitIndex 保证）。
 *
 * @param {bigint} bitIndex 位号（0 基）
 * @returns {{bitIndex: bigint, byteIndex: bigint, addressByte: bigint,
 *   bitInByte: number, address: string}}
 */
export function convertBitAddress(bitIndex) {
  const byteIndex = bitIndex / BigInt(BITS_PER_BYTE);
  const bitInByte = Number(bitIndex % BigInt(BITS_PER_BYTE));
  const addressByte = byteIndex ^ 1n;
  return {
    bitIndex,
    byteIndex,
    addressByte,
    bitInByte,
    address: `${addressByte}.${bitInByte}`,
  };
}

/**
 * 解析输入文本为位号并换算地址（空输入、非法输入分别返回空态与错误提示）。
 * @param {string} text 输入文本
 * @returns {{type: 'empty'} | {type: 'error', message: string} |
 *   ({type: 'success'} & ReturnType<typeof convertBitAddress>)}
 */
export function parseBitIndex(text) {
  const trimmed = text.trim();
  if (!trimmed) return { type: 'empty' };
  if (!NON_NEGATIVE_INTEGER.test(trimmed)) {
    return { type: 'error', message: '请输入非负整数位号（从 0 开始，如 0、8、16）' };
  }
  return { type: 'success', ...convertBitAddress(BigInt(trimmed)) };
}

/**
 * 位号所在「相邻字节对」（两个字节一组，地址在两字节之间互换）。
 * 用于页面展示当前位落在哪两个字节、互换前后分别是什么编号。
 *
 * @param {bigint} byteIndex 字节序号
 * @returns {Array<{byteIndex: bigint, addressByte: bigint,
 *   startBit: bigint, endBit: bigint}>}
 */
export function bytePair(byteIndex) {
  const first = byteIndex - (byteIndex % 2n);
  return [first, first + 1n].map((index) => ({
    byteIndex: index,
    addressByte: index ^ 1n,
    startBit: index * BigInt(BITS_PER_BYTE),
    endBit: index * BigInt(BITS_PER_BYTE) + BigInt(BITS_PER_BYTE - 1),
  }));
}

/** 地址文本：字节号.位号（点号两侧允许空白） */
const ADDRESS_TEXT = /^(\d+)\s*\.\s*(\d+)$/;

/**
 * 地址 → 位号：地址中的字节号是相邻字节互换后的编号，
 * 因此 字节序号 = 地址字节号 XOR 1，位号 = 字节序号 × 8 + 地址位号。
 */
export function bitFromAddress(addressByte, bitInByte) {
  const byteIndex = addressByte ^ 1n;
  const bitIndex = byteIndex * BigInt(BITS_PER_BYTE) + BigInt(bitInByte);
  return { inputAddress: `${addressByte}.${bitInByte}`, ...convertBitAddress(bitIndex) };
}

/**
 * 解析地址文本为位号（空输入、格式错误、地址位号越界分别返回空态与提示）。
 * @param {string} text 地址文本，如 1.0、0.7、3.0
 * @returns {{type: 'empty'} | {type: 'error', message: string} |
 *   ({type: 'success', input: string} & ReturnType<typeof bitFromAddress>)}
 */
export function parseAddress(text) {
  const trimmed = text.trim();
  if (!trimmed) return { type: 'empty' };
  const match = ADDRESS_TEXT.exec(trimmed);
  if (!match) {
    return { type: 'error', message: '请输入地址（格式：字节号.位号，如 1.0、0.7、3.0）' };
  }
  const bitInByte = Number(match[2]);
  if (!Number.isSafeInteger(bitInByte) || bitInByte > 7) {
    return { type: 'error', message: '地址点号后的位号须为 0~7' };
  }
  return { type: 'success', input: trimmed, ...bitFromAddress(BigInt(match[1]), bitInByte) };
}
