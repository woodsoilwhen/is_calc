import { useMemo, useState } from 'react';
import {
  BYTE_ORDER_OPTIONS,
  WIDTHS,
  buildBitmap,
  byteOrderNote,
  parseInput,
  swapBytes,
} from '../calc/intToSteps';
import './IntToSteps.css';

/**
 * Int转Steps：把输入的十进制整数按所选位宽展开成二进制位图，
 * 列出所有为 1 的位号（Step），并可切换字节序。
 *
 * 字节序语义（详见 src/calc/intToSteps.js）：
 *   大端 = 直接展开输入的数值；小端 = 先把数值的字节顺序倒过来再展开，
 *   因此两种模式的十六进制、二进制、位图与「为 1 的位」都不同。
 */
export default function IntToSteps() {
  const [text, setText] = useState('');
  // 默认 32 位 · 小端（按现场约定：设备按小端存放 32 位字）
  const [width, setWidth] = useState(32);
  const [byteOrder, setByteOrder] = useState('little');

  const parsed = useMemo(() => parseInput(text, width), [text, width]);

  /** 当前展开的数值（小端先交换字节）与其位图 */
  const expanded = useMemo(() => {
    if (parsed.type !== 'success') return null;
    const swapped = byteOrder === 'little' && width > 8;
    const value = swapped ? swapBytes(parsed.unsignedValue, width) : parsed.unsignedValue;
    return { value, swapped, bitmap: buildBitmap(value, width) };
  }, [parsed, width, byteOrder]);

  /** 十六进制文本（按数值位序，高字节在前） */
  const hex = expanded ? expanded.bitmap.bytes.map((byte) => byte.hex).join(' ') : '';

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>Int转Steps</h1>
          <p className="page-desc">
            十进制整数展开成二进制位图，列出所有为 1 的位号；可切换位宽与字节序。
          </p>
        </div>
      </header>

      <section className="steps-panel">
        <label className="steps-field" htmlFor="steps-input">
          <span className="steps-field-label">十进制数</span>
          <input
            id="steps-input"
            className="steps-input"
            type="text"
            autoComplete="off"
            spellCheck={false}
            placeholder="输入十进制整数，如 13、255、-1"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>

        <div className="steps-options">
          <div className="steps-option-group" role="group" aria-label="位宽">
            <span className="steps-option-group-label">位宽</span>
            {WIDTHS.map((w) => (
              <button
                key={w}
                type="button"
                className={`steps-option${w === width ? ' active' : ''}`}
                aria-pressed={w === width}
                onClick={() => setWidth(w)}
              >
                {w} 位
              </button>
            ))}
          </div>

          <div className="steps-option-group" role="group" aria-label="字节序">
            <span className="steps-option-group-label">字节序</span>
            {BYTE_ORDER_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`steps-option${option.value === byteOrder ? ' active' : ''}`}
                aria-pressed={option.value === byteOrder}
                onClick={() => setByteOrder(option.value)}
              >
                {option.label}（{option.hint}）
              </button>
            ))}
          </div>
        </div>
      </section>

      {parsed.type === 'error' && (
        <div className="steps-error" role="alert">
          {parsed.message}
        </div>
      )}

      {parsed.type === 'empty' && (
        <div className="steps-empty">
          输入十进制数后，这里显示它的二进制位与所有为 1 的位号
        </div>
      )}

      {parsed.type === 'success' && expanded && (
        <>
          <section className="steps-card">
            <div className="steps-card-title">
              为 1 的位（共 {expanded.bitmap.setBits.length} 位，按位号升序）
            </div>
            {expanded.bitmap.setBits.length > 0 ? (
              <div className="steps-bit-list">
                {expanded.bitmap.setBits.map((bit) => (
                  <span className="steps-bit-tag" key={bit.index}>
                    <span className="steps-bit-tag-index">位 {bit.index}</span>
                    <span className="steps-bit-tag-weight">
                      （2^{bit.index} = {(2 ** bit.index).toLocaleString('zh-CN')}）
                    </span>
                  </span>
                ))}
              </div>
            ) : (
              <div className="steps-empty">该数没有任何为 1 的位（数值为 0）</div>
            )}
            <div className="steps-bit-count">
              共 {width} 位：{expanded.bitmap.setBits.length} 位为 1，
              {width - expanded.bitmap.setBits.length} 位为 0
            </div>
          </section>

          <section className="steps-card">
            <div className="steps-card-title">
              位图（数值位序：位 {width - 1} → 位 0；高亮表示该位为 1）
            </div>
            <div className="steps-bytes">
              {expanded.bitmap.bytes.map((byte) => (
                <div className="steps-byte" key={byte.index}>
                  <span className="steps-byte-label">
                    字节 {byte.index}
                    {byte.index === 0
                      ? '（最低字节）'
                      : byte.index === expanded.bitmap.byteCount - 1
                        ? '（最高字节）'
                        : ''}
                  </span>
                  <div className="steps-bit-row">
                    {byte.bits.map((bit) => (
                      <span
                        key={bit.index}
                        className={`steps-bit${bit.value === 1 ? ' active' : ''}`}
                        title={`位 ${bit.index} = ${bit.value}`}
                      >
                        <span className="steps-bit-index">{bit.index}</span>
                        <span className="steps-bit-value">{bit.value}</span>
                      </span>
                    ))}
                  </div>
                  <span className="steps-byte-hex">0x{byte.hex}</span>
                </div>
              ))}
            </div>
            <p className="steps-footnote">
              位号为 0 基编号，位 n 的权重为 2^n（位 0 为最低位）。
              {byteOrderNote(expanded.bitmap.byteCount, byteOrder)}
            </p>
          </section>

          <section className="steps-card">
            <div className="steps-summary">
              <div className="steps-summary-item">
                <span className="steps-summary-label">十进制（输入）</span>
                <span className="steps-summary-value">{parsed.original}</span>
              </div>
              <div className="steps-summary-item">
                <span className="steps-summary-label">十六进制</span>
                <span className="steps-summary-value">{hex}</span>
              </div>
              <div className="steps-summary-item">
                <span className="steps-summary-label">二进制</span>
                <span className="steps-summary-value">{expanded.bitmap.binary}</span>
              </div>
              <div className="steps-summary-item">
                <span className="steps-summary-label">位宽 / 字节序</span>
                <span className="steps-summary-value">
                  {width} 位 · {byteOrder === 'little' ? '小端' : '大端'}
                </span>
              </div>
              {expanded.swapped && (
                <div className="steps-summary-item">
                  <span className="steps-summary-label">小端交换后（十进制）</span>
                  <span className="steps-summary-value">{expanded.value.toString()}</span>
                </div>
              )}
            </div>
            {parsed.negative && (
              <div className="steps-complement-note">
                负数按 {width} 位补码表示，对应无符号值 {parsed.unsignedValue.toString()}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
