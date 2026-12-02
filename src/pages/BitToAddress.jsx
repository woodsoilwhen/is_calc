import { useMemo, useState } from 'react';
import { bytePair, parseAddress, parseBitIndex } from '../calc/bitAddress';
import { useCopyText } from '../hooks/useCopyText';
import './BitToAddress.css';

/** 换算方向：位号 → 地址 / 地址 → 位号 */
const DIRECTIONS = [
  { value: 'toAddress', label: '位号 → 地址' },
  { value: 'toBit', label: '地址 → 位号' },
];

/**
 * 位号转地址：支持双向换算。
 *   - 位号 → 地址：输入位号（从 0 开始、无上限），返回「字节号.位号」地址；
 *   - 地址 → 位号：输入「字节号.位号」，反算位号（地址位号须为 0~7）。
 *
 * 换算规则（详见 src/calc/bitAddress.js）：
 *   每 8 位（位号 0~7）为一个字节，字节序号 = 位号 / 8；
 *   地址里的字节号是相邻两个字节互换后的编号（字节序号 0↔1、2↔3……），
 *   因此位号 0 → 1.0、8 → 0.0、16 → 3.0、24 → 2.0；位号恒为 0~7。
 */
export default function BitToAddress() {
  const [text, setText] = useState('');
  const [direction, setDirection] = useState(DIRECTIONS[0].value);

  const isForward = direction === 'toAddress';
  const parsed = useMemo(
    () => (isForward ? parseBitIndex(text) : parseAddress(text)),
    [isForward, text],
  );

  const outputText =
    parsed.type === 'success' ? (isForward ? parsed.address : parsed.bitIndex.toString()) : '';
  const { copied, copy } = useCopyText(outputText);
  const pair = parsed.type === 'success' ? bytePair(parsed.byteIndex) : [];

  /** 切换方向时，用当前结果回填另一个方向的输入，便于来回对照 */
  const switchDirection = (next) => {
    if (next === direction) return;
    if (parsed.type === 'success') {
      setText(next === 'toBit' ? parsed.address : parsed.bitIndex.toString());
    } else {
      setText('');
    }
    setDirection(next);
  };

  const inputLabel = isForward ? '位号（从 0 开始）' : '地址（字节号.位号）';
  const placeholder = isForward ? '输入位号，如 0、8、16' : '输入地址，如 1.0、0.7、3.0';
  const outputLabel = isForward ? '地址' : '位号';

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>位号转地址</h1>
          <p className="page-desc">
            输入位号或「字节号.位号」地址，双向换算；字节号按相邻两个字节两两互换。
          </p>
        </div>
      </header>

      <section className="bit-addr-panel">
        <div className="bit-addr-direction" role="group" aria-label="换算方向">
          {DIRECTIONS.map((item) => (
            <button
              key={item.value}
              type="button"
              className={item.value === direction ? 'active' : ''}
              aria-pressed={item.value === direction}
              onClick={() => switchDirection(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <label className="bit-addr-field" htmlFor="bit-addr-input">
          <span className="bit-addr-field-label">{inputLabel}</span>
          <input
            id="bit-addr-input"
            className="bit-addr-input"
            type="text"
            inputMode={isForward ? 'numeric' : 'decimal'}
            autoComplete="off"
            spellCheck={false}
            placeholder={placeholder}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
      </section>

      {parsed.type === 'error' && (
        <div className="bit-addr-error" role="alert">
          {parsed.message}
        </div>
      )}

      {parsed.type === 'empty' && (
        <div className="bit-addr-empty">
          {isForward
            ? '输入位号后，这里显示它对应的「字节号.位号」地址'
            : '输入地址后，这里显示它对应的位号'}
        </div>
      )}

      {parsed.type === 'success' && (
        <>
          <section className="bit-addr-card">
            <div className="bit-addr-card-title">{isForward ? '对应地址' : '对应位号'}</div>
            <div className="bit-addr-result">
              <span className="bit-addr-value">
                {isForward ? parsed.address : parsed.bitIndex.toString()}
              </span>
              <button
                type="button"
                className={`bit-addr-copy${copied ? ' done' : ''}`}
                onClick={() => void copy()}
                title={`复制${outputLabel}`}
                aria-label={`复制${outputLabel} ${outputText}`}
              >
                {copied ? '已复制' : '复制'}
              </button>
            </div>
            <div className="bit-addr-hint">
              {isForward
                ? '格式为「字节号.位号」，点号后的位号恒为 0~7'
                : '位号为 0 基编号，每 8 位（位号 0~7）为一个字节'}
            </div>
          </section>

          <section className="bit-addr-card">
            <div className="bit-addr-card-title">换算明细</div>
            <div className="bit-addr-summary">
              {isForward ? (
                <>
                  <div className="bit-addr-summary-item">
                    <span className="bit-addr-summary-label">输入位号</span>
                    <span className="bit-addr-summary-value">{parsed.bitIndex.toString()}</span>
                  </div>
                  <div className="bit-addr-summary-item">
                    <span className="bit-addr-summary-label">字节序号（互换前）</span>
                    <span className="bit-addr-summary-value">{parsed.byteIndex.toString()}</span>
                  </div>
                  <div className="bit-addr-summary-item">
                    <span className="bit-addr-summary-label">字节号（互换后）</span>
                    <span className="bit-addr-summary-value">{parsed.addressByte.toString()}</span>
                  </div>
                  <div className="bit-addr-summary-item">
                    <span className="bit-addr-summary-label">字节内位号</span>
                    <span className="bit-addr-summary-value">{parsed.bitInByte}</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="bit-addr-summary-item">
                    <span className="bit-addr-summary-label">输入地址</span>
                    <span className="bit-addr-summary-value">{parsed.input}</span>
                  </div>
                  <div className="bit-addr-summary-item">
                    <span className="bit-addr-summary-label">地址中的字节号</span>
                    <span className="bit-addr-summary-value">{parsed.addressByte.toString()}</span>
                  </div>
                  <div className="bit-addr-summary-item">
                    <span className="bit-addr-summary-label">对应字节序号</span>
                    <span className="bit-addr-summary-value">{parsed.byteIndex.toString()}</span>
                  </div>
                  <div className="bit-addr-summary-item">
                    <span className="bit-addr-summary-label">字节内位号</span>
                    <span className="bit-addr-summary-value">{parsed.bitInByte}</span>
                  </div>
                </>
              )}
            </div>

            <div className="bit-addr-pair">
              <div className="bit-addr-pair-title">所在字节对（相邻两个字节的地址互换）</div>
              {pair.map((item) => (
                <div
                  key={item.byteIndex.toString()}
                  className={`bit-addr-pair-row${
                    item.byteIndex === parsed.byteIndex ? ' active' : ''
                  }`}
                >
                  <span className="bit-addr-pair-index">
                    字节序号 {item.byteIndex.toString()}
                  </span>
                  <span className="bit-addr-pair-arrow" aria-hidden="true">
                    →
                  </span>
                  <span className="bit-addr-pair-byte">字节号 {item.addressByte.toString()}</span>
                  <span className="bit-addr-pair-range">
                    位 {item.startBit.toString()}~{item.endBit.toString()}
                  </span>
                </div>
              ))}
            </div>

            <p className="bit-addr-footnote">
              {isForward
                ? '规则：每 8 位（位号 0~7）为一个字节；地址 = 字节号.位号，字节号按相邻两个字节两两互换（字节序号 0↔1、2↔3、4↔5……）。示例：位号 0 → 1.0、8 → 0.0、16 → 3.0、24 → 2.0；位号与字节号都没有上限。'
                : '规则：地址中的字节号是相邻两个字节互换后的编号，位号 =（字节号 XOR 1）× 8 + 地址位号。示例：1.0 → 0、0.0 → 8、3.0 → 16、2.0 → 24；字节号与位号都没有上限。'}
            </p>
          </section>
        </>
      )}
    </div>
  );
}
