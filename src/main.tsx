import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const scrollTimers = new WeakMap<HTMLElement, number>();
function addScrollingClass(el: HTMLElement) {
  el.classList.add('is-scrolling');
  const prev = scrollTimers.get(el);
  if (prev !== undefined) window.clearTimeout(prev);
  scrollTimers.set(
    el,
    window.setTimeout(() => {
      el.classList.remove('is-scrolling');
      scrollTimers.delete(el);
    }, 550)
  );
}
function markScrolling(target: EventTarget | null) {
  if (!target) return;
  if (target === document || target === window || target === document.documentElement || target === document.body) {
    addScrollingClass(document.documentElement);
    addScrollingClass(document.body);
    return;
  }
  if (target instanceof HTMLElement) {
    addScrollingClass(target);
  }
}
document.addEventListener('scroll', (e) => markScrolling(e.target), {
  capture: true,
  passive: true,
});

createRoot(document.getElementById('root')!).render(<App />);
