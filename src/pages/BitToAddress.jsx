import { useMemo, useState } from 'react';
import { bytePair, parseBitIndex } from '../calc/bitAddress';
import { useCopyText } from '../hooks/useCopyText';
import './BitToAddress.css';

/**
 * 位号转地址：输入位号（从 0 开始、无上限），返回该位对应的「字节号.位号」地址。
 *
 * 换算规则（详见 src/calc/bitAddress.js）：
 *   每 8 位（位号 0~7）为一个字节，字节序号 = 位号 / 8；
 *   地址里的字节号是相邻两个字节互换后的编号（字节序号 0↔1、2↔3……），
 *   因此位号 0 → 1.0、8 → 0.0、16 → 3.0、24 → 2.0；位号恒为 0~7。
 */
export default function BitToAddress() {
  const [text, setText] = useState('');
  const parsed = useMemo(() => parseBitIndex(text), [text]);
  const addressText = parsed.type === 'success' ? parsed.address : '';
  const { copied, copy } = useCopyText(addressText);
  const pair = parsed.type === 'success' ? bytePair(parsed.byteIndex) : [];

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>位号转地址</h1>
          <p className="page-desc">
            输入位号，返回「字节号.位号」地址；字节号按相邻两个字节两两互换。
          </p>
        </div>
      </header>

      <section className="bit-addr-panel">
        <label className="bit-addr-field" htmlFor="bit-addr-input">
          <span className="bit-addr-field-label">位号（从 0 开始）</span>
          <input
            id="bit-addr-input"
            className="bit-addr-input"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            spellCheck={false}
            placeholder="输入位号，如 0、8、16"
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
          输入位号后，这里显示它对应的「字节号.位号」地址
        </div>
      )}

      {parsed.type === 'success' && (
        <>
          <section className="bit-addr-card">
            <div className="bit-addr-card-title">对应地址</div>
            <div className="bit-addr-result">
              <span className="bit-addr-value">{parsed.address}</span>
              <button
                type="button"
                className={`bit-addr-copy${copied ? ' done' : ''}`}
                onClick={() => void copy()}
                title="复制地址"
                aria-label={`复制地址 ${parsed.address}`}
              >
                {copied ? '已复制' : '复制'}
              </button>
            </div>
            <div className="bit-addr-hint">格式为「字节号.位号」，点号后的位号恒为 0~7</div>
          </section>

          <section className="bit-addr-card">
            <div className="bit-addr-card-title">换算明细</div>
            <div className="bit-addr-summary">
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
              规则：每 8 位（位号 0~7）为一个字节；地址 = 字节号.位号，字节号按相邻两个字节两两互换
              （字节序号 0↔1、2↔3、4↔5……）。 示例：位号 0 → 1.0、8 → 0.0、16 → 3.0、24 → 2.0；
              位号与字节号都没有上限。
            </p>
          </section>
        </>
      )}
    </div>
  );
}
