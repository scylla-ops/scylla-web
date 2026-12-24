import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { keepFocusInPage } from '../keep-focus.attachments.ts';

const page = (html: string) => {
  document.body.innerHTML = html;
};
const at = (selector: string) => {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`no ${selector}`);
  return element;
};
const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
/** The mutation is seen in a microtask, then the listener waits one frame. */
const settle = async () => {
  await frame();
  await frame();
};

let stop: () => void;
beforeEach(() => {
  stop = keepFocusInPage(document);
});
afterEach(() => {
  stop();
  document.body.innerHTML = '';
});

describe('keepFocusInPage', () => {
  it('gives the focus to the heading of the part, when "Try again" works and goes away', async () => {
    page(`<main><h1>Runner</h1><section><h2>Jobs</h2><div id="body">
      <div role="alert"><h3>Not loaded</h3><button>Try again</button></div></div></section></main>`);
    at('button').focus();

    at('#body').innerHTML = '<h3>Last jobs</h3><ul></ul>';
    await settle();

    expect(at('#body h3')).toHaveFocus();
    // Focusable only until the focus leaves: it is no stop of the keyboard.
    expect(at('#body h3')).toHaveAttribute('tabindex', '-1');
    at('#body h3').blur();
    expect(at('#body h3')).not.toHaveAttribute('tabindex');
  });

  it('takes the place that the page names before the heading', async () => {
    page(`<main><div id="root"><h1>Dashboard</h1><button id="edit">Edit</button></div></main>`);
    at('#edit').focus();

    at('#edit').outerHTML = '<button data-focus-home>Add a widget</button>';
    await settle();

    expect(at('[data-focus-home]')).toHaveFocus();
    expect(at('[data-focus-home]')).not.toHaveAttribute('tabindex');
  });

  it('gives the focus to the list, when a confirmation deletes the row that opened it', async () => {
    page(
      '<main><h1>Secrets</h1><ul><li id="a"><button>Delete A</button></li><li>B</li></ul></main>',
    );
    at('#a button').focus();
    document.body.insertAdjacentHTML(
      'beforeend',
      '<div role="alertdialog" data-state="open"><button>Delete</button></div>',
    );
    at('[role="alertdialog"] button').focus();

    at('#a').remove();
    at('[role="alertdialog"]').remove();
    await settle();

    expect(at('ul')).toHaveFocus();
  });

  it('goes back to the opener, when a confirmation closes by itself', async () => {
    page('<main><h1>Job</h1><button id="cancel">Cancel the job</button></main>');
    at('#cancel').focus();
    document.body.insertAdjacentHTML('beforeend', '<div role="menu"><button>Cancel</button></div>');
    at('[role="menu"] button').focus();
    at('[role="menu"]').outerHTML = '<div role="alertdialog"><button>Yes</button></div>';
    at('[role="alertdialog"] button').focus();

    at('[role="alertdialog"]').remove();
    await settle();

    expect(at('#cancel')).toHaveFocus();
  });

  it('lets a component place the focus itself', async () => {
    page('<main><h1>Projects</h1><button id="clear">Clear</button><input /></main>');
    at('#clear').focus();

    at('#clear').remove();
    requestAnimationFrame(() => undefined);
    at('input').focus();
    await settle();

    expect(at('input')).toHaveFocus();
  });

  it('does nothing while a dialog is open: its trap holds the focus', async () => {
    page(`<main><h1>Page</h1></main>
      <div role="dialog" data-state="open"><h2>Add</h2><button>Try again</button></div>`);
    at('button').focus();

    at('button').remove();
    await settle();

    expect(document.body).toHaveFocus();
  });

  it('does nothing when the page changes: the router owns the focus', async () => {
    page('<div id="frame"><main><h1>Old</h1><button>Open</button></main></div>');
    at('button').focus();

    at('#frame').innerHTML = '<main><h1>New</h1></main>';
    await settle();

    expect(document.body).toHaveFocus();
  });

  it('does nothing after a press on an empty part, also when the control goes away later', async () => {
    page('<main><h1>Jobs</h1><button>Retry</button></main>');
    at('button').focus();
    at('main').dispatchEvent(new Event('pointerdown', { bubbles: true }));
    at('button').blur();
    await new Promise(resolve => setTimeout(resolve));

    at('button').remove();
    await settle();

    expect(document.body).toHaveFocus();
  });

  it('passes over a heading that nobody sees', async () => {
    page(`<main><section><h2 aria-hidden="true">Copy</h2><h2 id="real">Runs</h2>
      <button>More</button></section></main>`);
    at('button').focus();

    at('button').remove();
    await settle();

    expect(at('#real')).toHaveFocus();
  });
});
