import { useEffect, useState } from 'react';
import Navbar from './components/Navbar';
import CurrentCalc from './pages/CurrentCalc';
import PowerResistorCalc from './pages/PowerResistorCalc';
import IntToSteps from './pages/IntToSteps';
import BitToAddress from './pages/BitToAddress';
import AnalogValue from './pages/AnalogValue';
import { PAGES } from './constants';

const STORAGE_KEY = 'page';

// 每个页面的标题与组件
const PAGE_VIEWS = {
  [PAGES.power]: { title: '功率电阻计算 · 电气计算器', Component: PowerResistorCalc },
  [PAGES.steps]: { title: 'Int转Steps · 电气计算器', Component: IntToSteps },
  [PAGES.bitAddress]: { title: '位号转地址 · 电气计算器', Component: BitToAddress },
  [PAGES.analog]: { title: '模拟量换算 · 电气计算器', Component: AnalogValue },
  [PAGES.current]: { title: '电流线径计算 · 电气计算器', Component: CurrentCalc },
};

const KNOWN_PAGES = Object.values(PAGES);

// 读取上次访问的页面（兼容旧版 localStorage 的 iframe 键与旧的 /pr_calc/ 路径）
function getInitialPage() {
  const saved =
    window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem('iframe');
  if (saved === '/pr_calc/') return PAGES.power;
  return KNOWN_PAGES.includes(saved) ? saved : PAGES.current;
}

export default function App() {
  const [page, setPage] = useState(getInitialPage);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, page);
  }, [page]);

  useEffect(() => {
    const view = PAGE_VIEWS[page] || PAGE_VIEWS[PAGES.current];
    document.title = view.title;
  }, [page]);

  const view = PAGE_VIEWS[page] || PAGE_VIEWS[PAGES.current];
  const ActivePage = view.Component;

  return (
    <div className="app">
      <Navbar page={page} onNavigate={setPage} />
      <main className="content">
        <ActivePage />
      </main>
    </div>
  );
}
