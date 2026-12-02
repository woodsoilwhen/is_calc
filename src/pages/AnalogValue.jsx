import { useMemo, useState } from 'react';
import {
  ANALOG_CHANNELS,
  CURRENT_CHANNELS,
  INPUT_BASES,
  VOLTAGE_CHANNELS,
  convertAnalog,
  describeChannel,
  formatPercent,
  formatPhysical,
  formulaText,
  fromPhysical,
  inverseFormulaText,
  parsePhysical,
  parseRawValue,
  regionRows,
  scaleHint,
} from '../calc/analogValue';
import './AnalogValue.css';

/** 换算方向：通道数值 → 实际值 / 实际值 → 通道数值 */
const DIRECTIONS = [
  { value: 'toPhysical', label: '数值 → 电压/电流' },
  { value: 'toRaw', label: '电压/电流 → 数值' },
];

/**
 * 模拟量换算：支持双向换算。
 *   - 数值 → 电压/电流：输入 AI/AO 通道数值（-32768 ~ 32767），按所选档位换算实际值；
 *   - 电压/电流 → 数值：输入实际值，按公式换算并四舍五入为通道整数，给出量化误差。
 * 两个方向都会按 S7-1200 模拟量模块的区间划分提示过冲、下冲、上溢、下溢。
 * 换算与区间划分详见 src/calc/analogValue.js。
 */
export default function AnalogValue() {
  const [text, setText] = useState('');
  const [channelValue, setChannelValue] = useState(ANALOG_CHANNELS[0].value);
  const [direction, setDirection] = useState(DIRECTIONS[0].value);
  const [inputBase, setInputBase] = useState(INPUT_BASES[0].value);

  const isForward = direction === 'toPhysical';
  const channel =
    ANALOG_CHANNELS.find((item) => item.value === channelValue) ?? ANALOG_CHANNELS[0];

  const parsed = useMemo(
    () => (isForward ? parseRawValue(text, inputBase) : parsePhysical(text)),
    [isForward, text, inputBase],
  );

  const result = useMemo(() => {
    if (parsed.type !== 'success') return null;
    return isForward ? convertAnalog(parsed.raw, channel) : fromPhysical(parsed.value, channel);
  }, [parsed, isForward, channel]);

  /** 切换方向时，用当前结果回填另一个方向的输入，便于来回对照 */
  const switchDirection = (next) => {
    if (next === direction) return;
    if (result?.type === 'success') {
      setText(
        next === 'toRaw'
          ? String(Number(result.value.toFixed(6)))
          : inputBase === 'hex'
            ? result.hex
            : String(result.raw),
      );
    } else {
      setText('');
    }
    setDirection(next);
  };

  /** 切换输入进制时按当前结果换算回填，便于十进制/十六进制对照 */
  const switchBase = (next) => {
    if (next === inputBase) return;
    if (isForward && parsed.type === 'success') {
      setText(next === 'hex' ? parsed.hex : String(parsed.raw));
    } else {
      setText('');
    }
    setInputBase(next);
  };

  /** 反向换算的取整说明 */
  const quantizeHint = (item) =>
    `按四舍五入取整；该数值对应实际值 ${formatPhysical(channel, item.value)}`;

  const renderOption = (item) => (
    <button
      key={item.value}
      type="button"
      className={`analog-option${item.value === channelValue ? ' active' : ''}`}
      aria-pressed={item.value === channelValue}
      onClick={() => setChannelValue(item.value)}
    >
      {item.label}
    </button>
  );

  const unitName = channel.kind === 'voltage' ? '电压' : '电流';
  const inputLabel = isForward ? '通道数值' : `实际值（${channel.unit}）`;
  const placeholder = isForward
    ? inputBase === 'hex'
      ? '输入 16 位十六进制数，如 6C00、0xFFFF'
      : '输入整数，如 0、13824、27648、32767'
    : `输入${unitName}，如 ${
        channel.kind === 'voltage' ? '0、5、10、11.7' : channel.offset === 4 ? '4、12、20、22' : '0、10、20、23'
      }`;

  const errorMessage =
    parsed.type === 'error'
      ? parsed.message
      : result?.type === 'out-of-range'
        ? result.message
        : null;

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>模拟量换算</h1>
          <p className="page-desc">
            输入通道数值或实际电压/电流，双向换算；超出额定范围时提示过冲与溢出。
          </p>
        </div>
      </header>

      <section className="analog-panel">
        <div className="analog-direction" role="group" aria-label="换算方向">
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

        <div className="analog-field">
          <div className="analog-field-head">
            <label className="analog-field-label" htmlFor="analog-input">
              {inputLabel}
            </label>
            {isForward && (
              <div className="analog-base" role="group" aria-label="通道数值进制">
                {INPUT_BASES.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    className={item.value === inputBase ? 'active' : ''}
                    aria-pressed={item.value === inputBase}
                    onClick={() => switchBase(item.value)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <input
            id="analog-input"
            className="analog-input"
            type="text"
            autoComplete="off"
            spellCheck={false}
            placeholder={placeholder}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>

        <div className="analog-options">
          <div className="analog-option-group" role="group" aria-label="电压档位">
            <span className="analog-option-group-label">电压</span>
            {VOLTAGE_CHANNELS.map(renderOption)}
          </div>

          <div className="analog-option-group" role="group" aria-label="电流档位">
            <span className="analog-option-group-label">电流</span>
            {CURRENT_CHANNELS.map(renderOption)}
          </div>
        </div>
      </section>

      {errorMessage && (
        <div className="analog-error" role="alert">
          {errorMessage}
        </div>
      )}

      {parsed.type === 'empty' && (
        <div className="analog-empty">
          {isForward
            ? '输入通道数值后，这里显示它对应的实际电压或电流'
            : '输入实际电压或电流后，这里显示它对应的通道数值'}
        </div>
      )}

      {result?.type === 'success' && (
        <>
          {result.status.tone !== 'ok' && (
            <div className={`analog-banner ${result.status.tone}`} role="alert">
              <i
                className={`fa ${
                  result.status.tone === 'danger' ? 'fa-exclamation-circle' : 'fa-exclamation-triangle'
                }`}
                aria-hidden="true"
              />
              <div>
                <strong>{result.status.label}</strong>
                <span>{result.status.message}</span>
              </div>
            </div>
          )}

          <section className="analog-card">
            <div className="analog-card-title">{isForward ? '对应实际值' : '对应通道数值'}</div>
            <div className="analog-result">
              <span className="analog-value">
                {isForward ? formatPhysical(channel, result.value) : result.raw}
              </span>
              {!isForward && <span className="analog-value-hex">{result.hex}</span>}
              <span className={`analog-status ${result.status.tone}`}>{result.status.label}</span>
            </div>
            <div className="analog-hint">
              {isForward ? scaleHint(channel) : quantizeHint(result)}
            </div>
          </section>

          <section className="analog-card">
            <div className="analog-card-title">换算明细</div>
            <div className="analog-summary">
              {isForward ? (
                <>
                  <div className="analog-summary-item">
                    <span className="analog-summary-label">输入数值</span>
                    <span className="analog-summary-value">{result.raw}</span>
                  </div>
                  <div className="analog-summary-item">
                    <span className="analog-summary-label">十六进制</span>
                    <span className="analog-summary-value">{result.hex}</span>
                  </div>
                  <div className="analog-summary-item">
                    <span className="analog-summary-label">信号档位</span>
                    <span className="analog-summary-value">{describeChannel(channel)}</span>
                  </div>
                  <div className="analog-summary-item">
                    <span className="analog-summary-label">满量程百分比</span>
                    <span className="analog-summary-value">{formatPercent(result.percent)}</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="analog-summary-item">
                    <span className="analog-summary-label">输入实际值</span>
                    <span className="analog-summary-value">
                      {formatPhysical(channel, result.input)}
                    </span>
                  </div>
                  <div className="analog-summary-item">
                    <span className="analog-summary-label">精确值（未取整）</span>
                    <span className="analog-summary-value">{result.rawExact.toFixed(2)}</span>
                  </div>
                  <div className="analog-summary-item">
                    <span className="analog-summary-label">量化误差</span>
                    <span className="analog-summary-value">
                      {formatPhysical(channel, result.residual)}
                    </span>
                  </div>
                  <div className="analog-summary-item">
                    <span className="analog-summary-label">满量程百分比</span>
                    <span className="analog-summary-value">{formatPercent(result.percent)}</span>
                  </div>
                </>
              )}
            </div>

            <div className="analog-regions">
              <div className="analog-regions-title">该档位的数值区间（S7-1200 模拟量模块）</div>
              {regionRows(channel).map((row) => {
                const active = row.key === result.status.key;
                return (
                  <div
                    key={row.key}
                    className={`analog-region-row${active ? ` active ${result.status.tone}` : ''}`}
                  >
                    <span className="analog-region-label">
                      {row.label}
                      {active && <span className="analog-region-current">当前</span>}
                    </span>
                    <span className="analog-region-range">{row.range}</span>
                  </div>
                );
              })}
            </div>

            <p className="analog-footnote">
              {isForward ? formulaText(channel) : inverseFormulaText(channel)}；满量程按 27648
              计算，过冲与溢出区的读数精度不再保证。 数据来源：
              <a
                href="https://www.ad.siemens.com.cn/productportal/prods/s7-1200_plc_easy_plus/06-IO/03-AIAO/05-FAQ.html"
                target="_blank"
                rel="noreferrer"
              >
                S7-1200 模拟量模块常见问题
              </a>
            </p>
          </section>
        </>
      )}
    </div>
  );
}
