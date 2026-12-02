import { afterEach, describe, expect, it, vi } from 'vitest';
import { followSections } from '../follow-sections.attachments.ts';

type Report = (entries: Partial<IntersectionObserverEntry>[]) => void;

/**
 * An `IntersectionObserver` that keeps the elements it observes, and `report` that gives it the
 * entries of a scroll.
 */
const stubObserver = () => {
  const observed: Element[] = [];
  let callback: IntersectionObserverCallback = () => {};
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(next: IntersectionObserverCallback) {
        callback = next;
      }
      observe(element: Element) {
        observed.push(element);
      }
      unobserve(element: Element) {
        observed.splice(observed.indexOf(element), 1);
      }
      disconnect() {}
    },
  );
  const report: Report = entries =>
    callback(entries as IntersectionObserverEntry[], {} as IntersectionObserver);
  return { observed, report };
};

const section = (id: string) => {
  const element = document.createElement('section');
  element.id = id;
  element.dataset.section = '';
  return element;
};

describe('followSections', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.replaceChildren();
  });

  it('marks no section at the top of the page, and stops listening at cleanup', () => {
    stubObserver();
    const onActive = vi.fn();
    const cleanup = followSections(onActive)(document.createElement('article')) as () => void;

    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
    window.dispatchEvent(new Event('scroll'));
    expect(onActive).toHaveBeenCalledWith('');

    onActive.mockClear();
    cleanup();
    window.dispatchEvent(new Event('scroll'));
    expect(onActive).not.toHaveBeenCalled();
  });

  it('reads the top of the page in the box that scrolls the article, not in the window', () => {
    stubObserver();
    const scroller = document.createElement('div');
    scroller.style.overflowY = 'auto';
    const article = document.createElement('article');
    scroller.append(article);
    document.body.append(scroller);
    const onActive = vi.fn();
    const cleanup = followSections(onActive)(article) as () => void;

    scroller.scrollTop = 0;
    scroller.dispatchEvent(new Event('scroll'));
    expect(onActive).toHaveBeenCalledWith('');
    cleanup();
  });

  it('follows a section that comes after the start, as a version that a filter shows again', async () => {
    const { observed } = stubObserver();
    const article = document.createElement('article');
    article.append(section('v0.7.5'));
    document.body.append(article);
    const cleanup = followSections(vi.fn())(article) as () => void;
    expect(observed.map(element => element.id)).toEqual(['v0.7.5']);

    article.append(section('v0.7.4'));
    await Promise.resolve();

    expect(observed.map(element => element.id)).toContain('v0.7.4');
    cleanup();
  });

  it('marks the section before again when the next one leaves the band on a scroll back', () => {
    const { report } = stubObserver();
    const article = document.createElement('article');
    const [first, second] = [section('v0.7.5'), section('v0.7.4')];
    article.append(first, second);
    document.body.append(article);
    const onActive = vi.fn();
    const cleanup = followSections(onActive)(article) as () => void;

    report([{ target: first, isIntersecting: true }]);
    expect(onActive).toHaveBeenLastCalledWith('v0.7.5');
    // The tall first section stays in the band while the second one enters it.
    report([{ target: second, isIntersecting: true }]);
    expect(onActive).toHaveBeenLastCalledWith('v0.7.4');
    // A scroll back up: only the second section changes, it leaves.
    report([{ target: second, isIntersecting: false }]);
    expect(onActive).toHaveBeenLastCalledWith('v0.7.5');
    cleanup();
  });

  it('stops following a section that leaves the article', async () => {
    const { observed, report } = stubObserver();
    const article = document.createElement('article');
    const [first, second] = [section('v0.7.5'), section('v0.7.4')];
    article.append(first, second);
    document.body.append(article);
    const onActive = vi.fn();
    const cleanup = followSections(onActive)(article) as () => void;
    report([
      { target: first, isIntersecting: true },
      { target: second, isIntersecting: true },
    ]);

    second.remove();
    await Promise.resolve();
    report([{ target: first, isIntersecting: true }]);

    expect(observed).toEqual([first]);
    expect(onActive).toHaveBeenLastCalledWith('v0.7.5');
    cleanup();
  });
});
