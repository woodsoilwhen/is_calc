import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * 把纯文本写入剪贴板，成功返回 true。
 * 优先 navigator.clipboard（安全上下文），非安全上下文 / 旧浏览器回退到
 * 隐藏 textarea + execCommand('copy')，失败返回 false 由调用方决定提示。
 */
export async function writeClipboardText(text) {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 权限被拒 / 非安全上下文：走回退方案
  }
  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-1000px';
    textarea.style.left = '-1000px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

/**
 * 复制按钮状态 Hook：copy() 成功写入后 copied 置 true，1.6 秒后自动恢复。
 * 定时器在文本变化 / 卸载时清理，避免重复点击叠加多个计时器。
 */
export function useCopyText(text) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);

  const clearTimer = useCallback(() => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const copy = useCallback(async () => {
    const ok = await writeClipboardText(text);
    if (!ok) return false;
    clearTimer();
    setCopied(true);
    timer.current = window.setTimeout(() => {
      setCopied(false);
      timer.current = null;
    }, 1600);
    return true;
  }, [text, clearTimer]);

  return { copied, copy };
}
